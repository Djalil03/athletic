/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** API origin for builds served apart from the API; empty → same origin (/api). */
  readonly VITE_API_URL?: string;
}
