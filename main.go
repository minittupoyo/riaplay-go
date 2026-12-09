package main

import (
	"embed"
	"log"

	"github.com/wailsapp/wails/v3/pkg/application"
)

//go:embed all:frontend/dist
var assets embed.FS

// ビルド時に -ldflags "-X main.version=..." で渡す
var version = "dev"

// AppService はアプリ自体の情報を返す
type AppService struct{}

func (AppService) Version() string { return version }

func main() {
	app := application.New(application.Options{
		Name:        "riaplay",
		Description: "Navidrome client",
		Services: []application.Service{
			application.NewService(&AppService{}),
			application.NewService(&SecretService{}),
			application.NewService(NewHTTPService()),
			application.NewService(&DiscordService{}),
			application.NewServiceWithOptions(NewDownloadService(), application.ServiceOptions{Route: downloadRoute}),
		},
		Assets: application.AssetOptions{
			Handler: application.AssetFileServerFS(assets),
		},
		Mac: application.MacOptions{
			ApplicationShouldTerminateAfterLastWindowClosed: true,
		},
	})

	app.Window.NewWithOptions(application.WebviewWindowOptions{
		Title:            "riaplay",
		Width:            1100,
		Height:           720,
		MinWidth:         360,
		MinHeight:        480,
		BackgroundColour: application.NewRGB(28, 28, 30),
		URL:              "/",
	})

	if err := app.Run(); err != nil {
		log.Fatal(err)
	}
}
