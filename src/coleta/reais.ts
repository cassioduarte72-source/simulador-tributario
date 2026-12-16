/**
 * Máscara de reais enquanto a pessoa digita.
 * "6000" fica R$ 6.000. A vírgula abre os centavos: "6000,5" fica R$ 6.000,5.
 * Campo vazio devolve null. Zero digitado devolve 0.
 */
export function mascararReais(bruto: string): { texto: string; valor: number | null } {
  const cleaned = bruto.replace(/[^\d,]/g, "");
  if (!cleaned) return { texto: "", valor: null };
  const commaAt = cleaned.indexOf(",");
  const intDigits = (commaAt >= 0 ? cleaned.slice(0, commaAt) : cleaned).replace(/^0+(?=\d)/, "").slice(0, 9);
  const decimals = commaAt >= 0 ? cleaned.slice(commaAt + 1).replace(/\D/g, "").slice(0, 2) : "";
  const shownInt = (intDigits || (commaAt >= 0 ? "0" : "")).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  const texto = commaAt >= 0 ? `R$ ${shownInt},${decimals}` : shownInt ? `R$ ${shownInt}` : "";
  if (!texto) return { texto: "", valor: null };
  return { texto, valor: lerReais(texto) };
}

export function formatarReais(valor: number): string {
  return valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export function somarReais(valores: number[]): number {
  const centavos = valores.reduce((total, valor) => total + Math.round(valor * 100), 0);
  return centavos / 100;
}

function lerReais(texto: string): number {
  let limpo = texto.trim().replace(/\s/g, "").replace(/^R\$/i, "");
  if (!limpo) return 0;
  const virgula = limpo.lastIndexOf(",");
  const ponto = limpo.lastIndexOf(".");
  if (virgula >= 0 && ponto >= 0) {
    limpo = virgula > ponto ? limpo.replace(/\./g, "").replace(",", ".") : limpo.replace(/,/g, "");
  } else if (virgula >= 0) {
    limpo = limpo.replace(/\./g, "").replace(",", ".");
  } else if (ponto >= 0) {
    const partes = limpo.split(".");
    const ultima = partes[partes.length - 1] ?? "";
    if (partes.length > 2 || ultima.length === 3) limpo = limpo.replace(/\./g, "");
  }
  const valor = Number(limpo);
  if (!Number.isFinite(valor) || valor < 0) return 0;
  return Math.round(valor * 100) / 100;
}
