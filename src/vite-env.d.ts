/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_BASE?: string
  readonly VITE_WS_PATH?: string
  readonly VITE_MYSQL_DBS?: string
  readonly VITE_PG_DBS?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
