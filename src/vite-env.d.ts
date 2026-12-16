/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** URL http(s) do painel ou webhook da Foco. Vazia: o formulário só mostra o JSON. */
  readonly VITE_FOCO_WEBHOOK_URL?: string;
  /** POST multipart do documento. Vazio usa o leitor de demonstração. */
  readonly VITE_FOCO_EXTRACAO_URL?: string;
  /** POST multipart do cadastro (JSON + arquivos). Vazio só mostra o JSON. */
  readonly VITE_FOCO_CADASTRO_URL?: string;
}
