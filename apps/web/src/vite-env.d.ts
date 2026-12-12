/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Địa chỉ gốc của apps/api, ví dụ `http://192.168.1.10:3001`. Bỏ trống → `<hostname>:3001`. */
  readonly VITE_API_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
