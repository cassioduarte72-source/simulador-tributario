/** Municípios do IBGE (API de localidades), nome + UF. A lista não traz alíquota de ISS. */
import raw from "./municipios.json";

export interface Municipio {
  id: number;
  nome: string;
  uf: string;
}

export const MUNICIPIOS: readonly Municipio[] = raw;

export function municipioLabel(city: Municipio): string {
  return `${city.nome}/${city.uf}`;
}
