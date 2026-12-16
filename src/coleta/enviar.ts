import type { ColetaPayload } from "./types";

export interface OpcoesEntrega {
  onSubmit?: (payload: ColetaPayload) => void | Promise<void>;
  /** URL de webhook. Vazio significa que não há destino HTTP. */
  webhookUrl?: string;
  fetchImpl?: typeof fetch;
}

export interface ResultadoEntrega {
  destino: "nenhum" | "callback" | "webhook" | "ambos";
  erros: string[];
}

export function urlDeWebhook(valor: string | undefined): string | null {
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

/**
 * Entrega o JSON. Sem callback e sem URL, a tela fica com o JSON e nada é enviado.
 * Não adiciona cabeçalho de autenticação.
 */
export async function entregarColeta(payload: ColetaPayload, opcoes: OpcoesEntrega = {}): Promise<ResultadoEntrega> {
  const erros: string[] = [];
  let callback = false;
  let webhook = false;

  if (opcoes.onSubmit) {
    try {
      await opcoes.onSubmit(payload);
      callback = true;
    } catch (erro) {
      erros.push(erro instanceof Error && erro.message ? erro.message : "Falha ao entregar os dados.");
    }
  }

  const informado = opcoes.webhookUrl?.trim() ?? "";
  const url = urlDeWebhook(informado);
  if (informado && !url) {
    erros.push("A URL de envio configurada não é um endereço http(s) válido. O JSON foi gerado mesmo assim.");
  } else if (url) {
    try {
      const fetchImpl = opcoes.fetchImpl ?? fetch;
      const resposta = await fetchImpl(url, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(payload),
        credentials: "omit",
        signal: AbortSignal.timeout(15000),
      });
      if (!resposta.ok) erros.push(`O webhook respondeu ${resposta.status}. O JSON continua nesta tela.`);
      else webhook = true;
    } catch {
      erros.push("Não foi possível contatar o webhook. O JSON continua nesta tela.");
    }
  }

  const destino = callback && webhook ? "ambos" : callback ? "callback" : webhook ? "webhook" : "nenhum";
  return { destino, erros };
}
