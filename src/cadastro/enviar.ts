import type { ArquivoGuardado } from "./armazen";
import type { CadastroPayload } from "./types";

export interface OpcoesCadastro {
  onSubmit?: (payload: CadastroPayload, arquivos: ArquivoGuardado[]) => void | Promise<void>;
  /** Recebe multipart: campo `dados` (JSON) e um arquivo por documento. */
  cadastroUrl?: string;
  fetchImpl?: typeof fetch;
}

export interface ResultadoCadastro {
  destino: "nenhum" | "callback" | "webhook" | "ambos";
  erros: string[];
}

export function urlHttp(valor: string | undefined): string | null {
  const texto = valor?.trim() ?? "";
  if (!texto) return null;
  try {
    const url = new URL(texto);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    return url.toString();
  } catch {
    return null;
  }
}

export async function entregarCadastro(
  payload: CadastroPayload,
  arquivos: ArquivoGuardado[],
  opcoes: OpcoesCadastro = {},
): Promise<ResultadoCadastro> {
  const erros: string[] = [];
  let callback = false;
  let webhook = false;
  if (opcoes.onSubmit) {
    try {
      await opcoes.onSubmit(payload, arquivos);
      callback = true;
    } catch (erro) {
      erros.push(erro instanceof Error && erro.message ? erro.message : "Falha ao entregar o cadastro.");
    }
  }
  const informado = opcoes.cadastroUrl?.trim() ?? "";
  const url = urlHttp(informado);
  if (informado && !url) {
    erros.push("A URL de cadastro não é um endereço http(s) válido. O JSON foi gerado mesmo assim.");
  } else if (url) {
    try {
      const corpo = new FormData();
      corpo.append("dados", JSON.stringify(payload));
      for (const arquivo of arquivos) {
        corpo.append(`arquivo_${arquivo.tipo}`, arquivo.blob, arquivo.nome);
      }
      const resposta = await (opcoes.fetchImpl ?? fetch)(url, {
        method: "POST",
        body: corpo,
        credentials: "omit",
        signal: AbortSignal.timeout(20000),
      });
      if (!resposta.ok) erros.push(`O cadastro respondeu ${resposta.status}. O JSON continua nesta tela.`);
      else webhook = true;
    } catch {
      erros.push("Não foi possível enviar o cadastro. O JSON continua nesta tela.");
    }
  }
  const destino = callback && webhook ? "ambos" : callback ? "callback" : webhook ? "webhook" : "nenhum";
  return { destino, erros };
}
