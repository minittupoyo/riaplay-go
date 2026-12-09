package main

import (
	"crypto/rand"
	"encoding/binary"
	"encoding/hex"
	"encoding/json"
	"errors"
	"io"
	"os"
	"strings"
	"sync"
	"time"
)

// ビルド時に -ldflags "-X main.discordClientID=..." で渡す。未設定なら環境変数 DISCORD_CLIENT_ID を使い、どちらも無ければ無効
var discordClientID string

// DiscordService はDiscordのIPC経由でRich Presenceを更新する
type DiscordService struct {
	mu   sync.Mutex
	conn io.ReadWriteCloser
}

type DiscordUpdate struct {
	Title    string  `json:"title"`
	Artist   string  `json:"artist"`
	Album    string  `json:"album"`
	Status   string  `json:"status"`
	CoverURL *string `json:"coverUrl"`
	Duration float64 `json:"duration"`
	Position float64 `json:"position"`
	Playing  bool    `json:"playing"`
}

func clientID() string {
	if discordClientID != "" {
		return discordClientID
	}
	return os.Getenv("DISCORD_CLIENT_ID")
}

const (
	opHandshake = 0
	opFrame     = 1
)

func writeFrame(w io.Writer, op int32, v any) error {
	b, err := json.Marshal(v)
	if err != nil {
		return err
	}
	buf := make([]byte, 8+len(b))
	binary.LittleEndian.PutUint32(buf[0:], uint32(op))
	binary.LittleEndian.PutUint32(buf[4:], uint32(len(b)))
	copy(buf[8:], b)
	_, err = w.Write(buf)
	return err
}

func readFrame(r io.Reader) ([]byte, error) {
	var h [8]byte
	if _, err := io.ReadFull(r, h[:]); err != nil {
		return nil, err
	}
	n := binary.LittleEndian.Uint32(h[4:])
	if n > 1<<20 {
		return nil, errors.New("discord: frame too large")
	}
	b := make([]byte, n)
	_, err := io.ReadFull(r, b)
	return b, err
}

// 接続していなければ繋ぐ。Discordが起動していないときはエラー
func (d *DiscordService) connect() error {
	if d.conn != nil {
		return nil
	}
	id := clientID()
	if id == "" {
		return errors.New("discord: client id not set")
	}
	c, err := dialDiscord()
	if err != nil {
		return err
	}
	if err := writeFrame(c, opHandshake, map[string]any{"v": 1, "client_id": id}); err != nil {
		c.Close()
		return err
	}
	if _, err := readFrame(c); err != nil {
		c.Close()
		return err
	}
	d.conn = c
	return nil
}

func (d *DiscordService) setActivity(activity any) error {
	if err := d.connect(); err != nil {
		return err
	}
	nonce := make([]byte, 8)
	rand.Read(nonce)
	err := writeFrame(d.conn, opFrame, map[string]any{
		"cmd":   "SET_ACTIVITY",
		"nonce": hex.EncodeToString(nonce),
		"args":  map[string]any{"pid": os.Getpid(), "activity": activity},
	})
	if err == nil {
		_, err = readFrame(d.conn)
	}
	if err != nil {
		d.conn.Close()
		d.conn = nil
	}
	return err
}

// 送信に失敗したら(Discordの再起動など)繋ぎ直して一度だけ再送する
func (d *DiscordService) send(activity any) {
	d.mu.Lock()
	defer d.mu.Unlock()
	if d.setActivity(activity) != nil {
		d.setActivity(activity)
	}
}

// Update は再生中は経過時間バー付きで表示し、一時停止中は時間なしで表示する
func (d *DiscordService) Update(u DiscordUpdate) {
	display := 0
	switch u.Status {
	case "title":
		display = 2
	case "artist":
		display = 1
	}
	a := map[string]any{
		"type":                2,
		"details":             u.Title,
		"state":               u.Artist,
		"status_display_type": display,
	}
	assets := map[string]any{}
	if u.Album != "" {
		assets["large_text"] = u.Album
	}
	// 公開URL(https)のみ受け付ける。認証情報を含みうるURLは渡さない
	if u.CoverURL != nil && strings.HasPrefix(*u.CoverURL, "https://") && !strings.Contains(*u.CoverURL, "@") {
		assets["large_image"] = *u.CoverURL
	}
	if len(assets) > 0 {
		a["assets"] = assets
	}
	if u.Playing && u.Duration > 0 {
		start := time.Now().UnixMilli() - int64(max(u.Position, 0)*1000)
		a["timestamps"] = map[string]any{"start": start, "end": start + int64(u.Duration*1000)}
	}
	d.send(a)
}

func (d *DiscordService) Clear() {
	d.send(nil)
}
