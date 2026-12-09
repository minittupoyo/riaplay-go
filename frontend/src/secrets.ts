import { SecretService } from "../bindings/riaplay";

/** 秘密情報(サーバーのパスワードなど)の保存先。OSのキーチェーン(Go側の SecretService) */
export const secretSet = (key: string, value: string): Promise<void> => SecretService.Set(key, value);
export const secretGet = (key: string): Promise<string | null> => SecretService.Get(key);
export const secretDelete = (key: string): Promise<void> => SecretService.Delete(key);
