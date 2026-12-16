import type { CamposExtraidos, ProvedorExtracao, ResultadoExtracao, TipoDocumento } from "./types";

const DEMO: CamposExtraidos = {
  nome: { valor: "Maria Oliveira Demo", confianca: "alta" },
  cpf: { valor: "529.982.247-25", confianca: "alta" },
  rg: { valor: "1234567-8", confianca: "alta" },
  orgaoEmissor: { valor: "SSP/BA", confianca: "baixa" },
  dataNascimento: { valor: "1992-08-15", confianca: "alta" },
  filiacao: { valor: "Ana Demo e João Demo", confianca: "baixa" },
  naturalidade: { valor: "Salvador/BA", confianca: "baixa" },
  cep: { valor: "40010-000", confianca: "alta" },
  numero: { valor: "100", confianca: "baixa" },
  conselhoNumero: { valor: "012345", confianca: "alta" },
  conselhoUf: { valor: "BA", confianca: "alta" },
  inscricaoImobiliaria: { valor: "123.456-7", confianca: "baixa" },
};

const POR_TIPO: Record<TipoDocumento, (keyof CamposExtraidos)[]> = {
  identidade: ["nome", "cpf", "rg", "orgaoEmissor", "dataNascimento", "filiacao", "naturalidade"],
  conselho: ["conselhoNumero", "conselhoUf", "nome"],
  "comprovante-residencia": ["cep", "numero", "nome"],
  "iptu-ou-contrato": ["inscricaoImobiliaria", "cep", "numero"],
  "certidao-casamento": ["nome"],
};

/** Leitor local. Não olha o conteúdo do arquivo: serve para demonstrar a revisão. */
export function extrairMock(tipo: TipoDocumento): ResultadoExtracao {
  const campos: CamposExtraidos = {};
  for (const chave of POR_TIPO[tipo]) {
    const campo = DEMO[chave];
    if (campo) campos[chave] = { ...campo };
  }
  return { provedor: "mock", campos };
}

export function mesclarCampos(atual: CamposExtraidos, novo: CamposExtraidos): CamposExtraidos {
  const saida: CamposExtraidos = { ...atual };
  for (const chave of Object.keys(novo) as (keyof CamposExtraidos)[]) {
    const campo = novo[chave];
    if (!campo?.valor) continue;
    const anterior = saida[chave];
    if (!anterior || anterior.confianca === "baixa" || campo.confianca === "alta") {
      saida[chave] = { ...campo };
    }
  }
  return saida;
}

function lerCampo(valor: unknown): { valor: string; confianca: "alta" | "baixa" } | null {
  if (!valor || typeof valor !== "object") return null;
  const registro = valor as { valor?: unknown; confianca?: unknown };
  if (typeof registro.valor !== "string" || !registro.valor.trim()) return null;
  const confianca = registro.confianca === "baixa" ? "baixa" : "alta";
  return { valor: registro.valor.trim(), confianca };
}

/** O backend devolve `{ campos: { nome: { valor, confianca } } }`. Sem cabeçalho de autenticação. */
export async function extrairRemoto(
  arquivo: File,
  tipo: TipoDocumento,
  url: string,
  fetchImpl: typeof fetch = fetch,
): Promise<ResultadoExtracao> {
  const corpo = new FormData();
  corpo.append("arquivo", arquivo, arquivo.name);
  corpo.append("tipoDocumento", tipo);
  const resposta = await fetchImpl(url, {
    method: "POST",
    body: corpo,
    credentials: "omit",
    signal: AbortSignal.timeout(20000),
  });
  if (!resposta.ok) throw new Error(`A leitura respondeu ${resposta.status}.`);
  const json = (await resposta.json()) as { campos?: Record<string, unknown> };
  const campos: CamposExtraidos = {};
  for (const chave of Object.keys(json.campos ?? {}) as (keyof CamposExtraidos)[]) {
    const campo = lerCampo(json.campos?.[chave]);
    if (campo) campos[chave] = campo;
  }
  return { provedor: "remoto", campos };
}

export interface OpcoesExtracao {
  url?: string;
  fetchImpl?: typeof fetch;
}

/**
 * Se `VITE_FOCO_EXTRACAO_URL` estiver vazia, usa o mock.
 * Com URL, chama o endpoint e não disfarça falha com dados de demonstração.
 */
export async function extrairDados(arquivo: File, tipo: TipoDocumento, opcoes: OpcoesExtracao = {}): Promise<ResultadoExtracao> {
  if (!arquivo || arquivo.size <= 0) throw new Error("O arquivo está vazio.");
  const url = opcoes.url?.trim() ?? "";
  if (!url) return extrairMock(tipo);
  return extrairRemoto(arquivo, tipo, url, opcoes.fetchImpl);
}

export function provedorDe(url: string | undefined): ProvedorExtracao {
  return url?.trim() ? "remoto" : "mock";
}
