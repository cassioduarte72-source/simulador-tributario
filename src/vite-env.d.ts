/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** URL http(s) do painel ou webhook da Foco. Vazia: o formulário só mostra o JSON. */
  readonly VITE_FOCO_WEBHOOK_URL?: string;
}
