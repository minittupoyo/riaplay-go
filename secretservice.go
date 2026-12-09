package main

import (
	"errors"

	"github.com/zalando/go-keyring"
)

// OSキーチェーン上のサービス名
const keyringService = "net.minittu.riaplay"

// SecretService はパスワード等をOSのキーチェーンに保存する
type SecretService struct{}

func (SecretService) Set(key, value string) error {
	return keyring.Set(keyringService, key, value)
}

// Get は存在しなければnilを返す
func (SecretService) Get(key string) (*string, error) {
	v, err := keyring.Get(keyringService, key)
	if errors.Is(err, keyring.ErrNotFound) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	return &v, nil
}

// Delete は存在しなくてもエラーにしない
func (SecretService) Delete(key string) error {
	err := keyring.Delete(keyringService, key)
	if errors.Is(err, keyring.ErrNotFound) {
		return nil
	}
	return err
}
