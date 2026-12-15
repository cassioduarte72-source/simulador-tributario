/**
 * Lista de serviços anexa à LC nº 116/2003, no texto compilado do Planalto.
 * Quando o subitem foi alterado, ficou a redação mais nova (em geral a LC nº 157/2016).
 * Itens vetados (7.15, 13.01 e os que não chegaram a ser promulgados) não entram.
 * Não inventar código: a lista é gerada só do que o texto oficial traz.
 */
import raw from "./lc116.json";

export interface Lc116Item {
  code: string;
  description: string;
  group: string;
  groupTitle: string;
}

export const LC116_ITEMS: readonly Lc116Item[] = raw;

export function findLc116(code: string): Lc116Item | undefined {
  return LC116_ITEMS.find((item) => item.code === code);
}

export function lc116Label(item: Lc116Item): string {
  return `${item.code} – ${item.description}`;
}
