# riaplay (Wails)

Navidrome用クライアント[riaplay](https://github.com/minittupoyo/riaplay)の、Wails v3(Go + React)版。

- 音声再生: WebViewの`<audio>`。OSのメディアコントロールはMedia Session API経由
- Goが担当するもの: キーチェーン保存(`SecretService`)、CORSを避けるHTTP代行(`HTTPService`)、オフライン用ダウンロード(`DownloadService`)、Discord Rich Presence(`DiscordService`)

## 開発

```sh
wails3 dev      # 開発
wails3 build    # bin/riaplay.exe を生成
```

Goのサービスを変更したら`wails3 generate bindings -ts -i`でバインディングを作り直す。

Discord Rich Presenceを使うには、実行時に環境変数`DISCORD_CLIENT_ID`へアプリケーションIDを設定する(`go build -ldflags "-X main.discordClientID=<ID>"`で埋め込むことも可能)。
