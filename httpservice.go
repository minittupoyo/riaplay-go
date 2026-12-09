package main

import (
	"context"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strings"
	"time"
)

// HTTPService はWebViewのCORS制約を受けない外部HTTPリクエストを代行する
type HTTPService struct {
	client *http.Client
}

type FetchRequest struct {
	Method  string            `json:"method"`
	URL     string            `json:"url"`
	Headers map[string]string `json:"headers"`
	Body    string            `json:"body"`
}

type FetchResponse struct {
	Status int `json:"status"`
	// リダイレクト後の最終URL
	URL  string `json:"url"`
	Body string `json:"body"`
}

const maxFetchBody = 32 << 20

func NewHTTPService() *HTTPService {
	return &HTTPService{client: &http.Client{Timeout: 30 * time.Second}}
}

func (s *HTTPService) Fetch(ctx context.Context, r FetchRequest) (FetchResponse, error) {
	u, err := url.Parse(r.URL)
	if err != nil {
		return FetchResponse{}, err
	}
	if u.Scheme != "http" && u.Scheme != "https" {
		return FetchResponse{}, fmt.Errorf("http(s)以外は取得できません")
	}
	method := r.Method
	if method == "" {
		method = http.MethodGet
	}
	var body io.Reader
	if r.Body != "" {
		body = strings.NewReader(r.Body)
	}
	req, err := http.NewRequestWithContext(ctx, method, r.URL, body)
	if err != nil {
		return FetchResponse{}, err
	}
	req.Header.Set("User-Agent", "riaplay")
	for k, v := range r.Headers {
		req.Header.Set(k, v)
	}
	resp, err := s.client.Do(req)
	if err != nil {
		return FetchResponse{}, err
	}
	defer resp.Body.Close()
	b, err := io.ReadAll(io.LimitReader(resp.Body, maxFetchBody))
	if err != nil {
		return FetchResponse{}, err
	}
	return FetchResponse{Status: resp.StatusCode, URL: resp.Request.URL.String(), Body: string(b)}, nil
}
