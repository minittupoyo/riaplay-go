package main

import (
	"context"
	"errors"
	"fmt"
	"io"
	"mime"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"time"

	"github.com/wailsapp/wails/v3/pkg/application"
)

// DownloadService はオフライン再生用のファイル取得・保存・削除を担当する。
// 保存した曲の管理(一覧・メタデータ)はフロント側が持つ。進捗は download-progress イベントで返す。
type DownloadService struct {
	mu      sync.Mutex
	cancels map[string]context.CancelFunc
}

type Downloaded struct {
	Path string `json:"path"`
	// ServeHTTP で配信するときのURL(アプリ内の相対パス)
	URL  string `json:"url"`
	Size int64  `json:"size"`
}

type DownloadProgress struct {
	ID       string `json:"id"`
	Received int64  `json:"received"`
	Total    int64  `json:"total"`
}

const downloadRoute = "/downloads"

func init() {
	application.RegisterEvent[DownloadProgress]("download-progress")
}

func NewDownloadService() *DownloadService {
	return &DownloadService{cancels: map[string]context.CancelFunc{}}
}

// 保存先のルート
func downloadRoot() (string, error) {
	d, err := os.UserConfigDir()
	if err != nil {
		return "", err
	}
	return filepath.Join(d, "net.minittu.riaplay", "downloads"), nil
}

// パスに使える文字だけにする(".." や区切り文字で外へ出さない)
func sanitize(s string) string {
	var b strings.Builder
	n := 0
	for _, c := range s {
		if n >= 100 {
			break
		}
		n++
		if c < 128 && (c >= 'a' && c <= 'z' || c >= 'A' && c <= 'Z' || c >= '0' && c <= '9' || c == '-' || c == '_') {
			b.WriteRune(c)
		} else {
			b.WriteByte('_')
		}
	}
	if b.Len() == 0 {
		return "_"
	}
	return b.String()
}

// 拡張子は Content-Disposition、なければ Content-Type から決める(不明なら bin)
func extOf(h http.Header) string {
	if _, params, err := mime.ParseMediaType(h.Get("Content-Disposition")); err == nil {
		if name := params["filename"]; name != "" {
			if e := strings.ToLower(strings.TrimPrefix(filepath.Ext(name), ".")); e != "" && len(e) <= 5 && isAlnum(e) {
				return e
			}
		}
	}
	ct, _, _ := mime.ParseMediaType(h.Get("Content-Type"))
	switch ct {
	case "audio/flac", "audio/x-flac":
		return "flac"
	case "audio/mpeg", "audio/mp3":
		return "mp3"
	case "audio/mp4", "audio/x-m4a", "audio/m4a", "audio/aac":
		return "m4a"
	case "audio/ogg", "application/ogg":
		return "ogg"
	case "audio/opus":
		return "opus"
	case "audio/wav", "audio/x-wav", "audio/wave":
		return "wav"
	case "image/jpeg":
		return "jpg"
	case "image/png":
		return "png"
	case "image/webp":
		return "webp"
	}
	return "bin"
}

func isAlnum(s string) bool {
	for _, c := range s {
		if !(c >= 'a' && c <= 'z' || c >= '0' && c <= '9') {
			return false
		}
	}
	return true
}

type progressReader struct {
	r        io.Reader
	ctx      context.Context
	received int64
	last     time.Time
	total    int64
	report   func(received, total int64)
}

func (p *progressReader) Read(b []byte) (int, error) {
	if err := p.ctx.Err(); err != nil {
		return 0, errors.New("cancelled")
	}
	n, err := p.r.Read(b)
	p.received += int64(n)
	if time.Since(p.last) >= 150*time.Millisecond {
		p.last = time.Now()
		p.report(p.received, p.total)
	}
	return n, err
}

// run は URL を dir/name.<拡張子> に保存する。途中は .part に書き、完了したら名前を付け替える
func run(ctx context.Context, rawURL, dir, name string, report func(received, total int64)) (_ Downloaded, err error) {
	if err := os.MkdirAll(dir, 0o755); err != nil {
		return Downloaded{}, err
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, rawURL, nil)
	if err != nil {
		return Downloaded{}, err
	}
	req.Header.Set("User-Agent", "riaplay")
	client := &http.Client{Transport: &http.Transport{Proxy: http.ProxyFromEnvironment, ResponseHeaderTimeout: 15 * time.Second}}
	resp, err := client.Do(req)
	if err != nil {
		return Downloaded{}, err
	}
	defer resp.Body.Close()
	if resp.StatusCode < 200 || resp.StatusCode > 299 {
		return Downloaded{}, fmt.Errorf("HTTP %d", resp.StatusCode)
	}
	// Subsonic はエラーのときも 200 で JSON を返す
	ct := strings.ToLower(resp.Header.Get("Content-Type"))
	if strings.HasPrefix(ct, "application/json") || strings.HasPrefix(ct, "text/") {
		return Downloaded{}, errors.New("サーバーがファイルを返しませんでした")
	}
	ext := extOf(resp.Header)
	dest := filepath.Join(dir, name+"."+ext)
	part := dest + ".part"
	f, err := os.Create(part)
	if err != nil {
		return Downloaded{}, err
	}
	total := max(resp.ContentLength, 0)
	pr := &progressReader{r: resp.Body, ctx: ctx, total: total, last: time.Now(), report: report}
	_, err = io.Copy(f, pr)
	if cerr := f.Close(); err == nil {
		err = cerr
	}
	if err != nil {
		os.Remove(part)
		return Downloaded{}, err
	}
	os.Remove(dest)
	if err := os.Rename(part, dest); err != nil {
		return Downloaded{}, err
	}
	report(pr.received, max(total, pr.received))
	return Downloaded{Path: dest, Size: pr.received}, nil
}

// Download は dir(サーバーごとのサブフォルダ)と name(拡張子なしのファイル名)をサニタイズして保存する
func (s *DownloadService) Download(id, rawURL, dir, name string) (Downloaded, error) {
	u, err := url.Parse(rawURL)
	if err != nil {
		return Downloaded{}, err
	}
	if u.Scheme != "http" && u.Scheme != "https" {
		return Downloaded{}, errors.New("http(s) 以外は取得できません")
	}
	root, err := downloadRoot()
	if err != nil {
		return Downloaded{}, err
	}
	ctx, cancel := context.WithCancel(context.Background())
	s.mu.Lock()
	s.cancels[id] = cancel
	s.mu.Unlock()
	defer func() {
		cancel()
		s.mu.Lock()
		delete(s.cancels, id)
		s.mu.Unlock()
	}()
	d, err := run(ctx, rawURL, filepath.Join(root, sanitize(dir)), sanitize(name), func(received, total int64) {
		application.Get().Event.Emit("download-progress", DownloadProgress{ID: id, Received: received, Total: total})
	})
	if err != nil {
		return Downloaded{}, err
	}
	rel, _ := filepath.Rel(root, d.Path)
	d.URL = downloadRoute + "/" + filepath.ToSlash(rel)
	return d, nil
}

func (s *DownloadService) Cancel(id string) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if c := s.cancels[id]; c != nil {
		c()
	}
}

// Delete は保存したファイルを消す。downloads フォルダの外は消さない。すでに無ければ成功扱い
func (s *DownloadService) Delete(path string) error {
	root, err := downloadRoot()
	if err != nil {
		return err
	}
	root, err = filepath.EvalSymlinks(root)
	if err != nil {
		return nil
	}
	file, err := filepath.EvalSymlinks(path)
	if errors.Is(err, os.ErrNotExist) {
		return nil
	}
	if err != nil {
		return err
	}
	if rel, err := filepath.Rel(root, file); err != nil || rel == "." || strings.HasPrefix(rel, "..") {
		return errors.New("保存フォルダの外は削除できません")
	}
	if err := os.Remove(file); err != nil {
		return err
	}
	os.Remove(filepath.Dir(file)) // 空になったときだけ消える
	return nil
}

// ServeHTTP は保存済みファイルをアプリ内から参照できるように配信する(Rangeにも対応)
func (s *DownloadService) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	root, err := downloadRoot()
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}
	clean := filepath.Clean(filepath.FromSlash(r.URL.Path))
	if clean == "." || clean == string(filepath.Separator) || strings.Contains(clean, "..") {
		http.NotFound(w, r)
		return
	}
	f, err := os.Open(filepath.Join(root, clean))
	if err != nil {
		http.NotFound(w, r)
		return
	}
	defer f.Close()
	st, err := f.Stat()
	if err != nil || st.IsDir() {
		http.NotFound(w, r)
		return
	}
	http.ServeContent(w, r, st.Name(), st.ModTime(), f)
}
