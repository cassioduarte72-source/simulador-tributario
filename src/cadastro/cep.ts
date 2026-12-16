import type { EnderecoViaCep } from "./types";

export function digitosCep(valor: string): string {
  return valor.replace(/\D/g, "").slice(0, 8);
}

export function mascararCep(valor: string): string {
  const digitos = digitosCep(valor);
  if (digitos.length <= 5) return digitos;
  return `${digitos.slice(0, 5)}-${digitos.slice(5)}`;
}

interface RespostaViaCep {
  erro?: boolean | string;
  cep?: string;
  logradouro?: string;
  bairro?: string;
  localidade?: string;
  uf?: string;
}

/** Completa logradouro, bairro, cidade e UF. O número da porta não vem da consulta. */
export async function consultarCep(valor: string, fetchImpl: typeof fetch = fetch): Promise<EnderecoViaCep | null> {
  const cep = digitosCep(valor);
  if (cep.length !== 8) return null;
  const resposta = await fetchImpl(`https://viacep.com.br/ws/${cep}/json/`);
  if (!resposta.ok) throw new Error("A consulta de CEP não respondeu.");
  const json = (await resposta.json()) as RespostaViaCep;
  if (json.erro === true || json.erro === "true" || !json.localidade || !json.uf) return null;
  return {
    cep: mascararCep(json.cep || cep),
    logradouro: json.logradouro?.trim() ?? "",
    bairro: json.bairro?.trim() ?? "",
    cidade: json.localidade.trim(),
    uf: json.uf.trim().toUpperCase(),
  };
}
