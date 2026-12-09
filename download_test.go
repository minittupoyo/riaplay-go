package main

import (
	"context"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"testing"
)

func TestSanitize(t *testing.T) {
	for in, want := range map[string]string{"../../etc/passwd": "______etc_passwd", "a1-B_2": "a1-B_2", "": "_"} {
		if got := sanitize(in); got != want {
			t.Errorf("sanitize(%q)=%q want %q", in, got, want)
		}
	}
}

func TestExtOf(t *testing.T) {
	h := http.Header{}
	h.Set("Content-Disposition", `attachment; filename="01 Song.FLAC"`)
	if got := extOf(h); got != "flac" {
		t.Errorf("got %q", got)
	}
	h = http.Header{}
	h.Set("Content-Type", "audio/mpeg")
	if got := extOf(h); got != "mp3" {
		t.Errorf("got %q", got)
	}
	if got := extOf(http.Header{}); got != "bin" {
		t.Errorf("got %q", got)
	}
}

func serve(ct, body string) *httptest.Server {
	return httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", ct)
		w.Write([]byte(body))
	}))
}

func TestRunDownloads(t *testing.T) {
	srv := serve("audio/flac", "fLaC-test-data")
	defer srv.Close()
	dir := t.TempDir()
	var last [2]int64
	d, err := run(context.Background(), srv.URL, dir, "song1", func(r, tot int64) { last = [2]int64{r, tot} })
	if err != nil {
		t.Fatal(err)
	}
	if filepath.Base(d.Path) != "song1.flac" || d.Size != 14 || last != [2]int64{14, 14} {
		t.Errorf("%+v %v", d, last)
	}
	if _, err := os.Stat(d.Path + ".part"); err == nil {
		t.Error("part file left")
	}
}

func TestRunRejectsJSON(t *testing.T) {
	srv := serve("application/json", `{"subsonic-response":{"status":"failed"}}`)
	defer srv.Close()
	dir := t.TempDir()
	if _, err := run(context.Background(), srv.URL, dir, "x", func(int64, int64) {}); err == nil {
		t.Error("expected error")
	}
	if left, _ := os.ReadDir(dir); len(left) != 0 {
		t.Errorf("left files: %v", left)
	}
}

func TestRunCancelled(t *testing.T) {
	srv := serve("audio/mpeg", "abc")
	defer srv.Close()
	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	dir := t.TempDir()
	if _, err := run(ctx, srv.URL, dir, "c", func(int64, int64) {}); err == nil {
		t.Error("expected error")
	}
	if left, _ := os.ReadDir(dir); len(left) != 0 {
		t.Errorf("left files: %v", left)
	}
}
