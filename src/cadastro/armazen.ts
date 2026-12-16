import type { CamposExtraidos, TipoDocumento } from "./types";

export const CHAVE_RASCUNHO = "foco-cadastro-rascunho-v1";

export function chaveRascunho(profissaoId: string): string {
  return `${CHAVE_RASCUNHO}:${profissaoId}`;
}
const BANCO = "foco-cadastro";
const LOJA = "arquivos";

export interface ArquivoGuardado {
  tipo: TipoDocumento;
  nome: string;
  mime: string;
  tamanho: number;
  blob: Blob;
}

export interface RascunhoPersistido {
  versao: 1;
  passo: 0 | 1 | 2;
  profissaoId: string;
  campos: CamposExtraidos;
  locais: string[];
  faturamentoFaixa: string;
  funcionarios: string;
  nomesEmpresa: [string, string, string];
  nomeFantasia: string;
  banco: string;
  bancoOutro: string;
  capitalSocial: number | null;
  email: string;
  estadoCivil: string;
  regimeBens: string;
  especifico: Record<string, string | string[]>;
  editados: string[];
  lgpd: boolean;
  cepConsultado: string;
  atualizadoEm: string;
}

export function rascunhoVazio(profissaoId: string): RascunhoPersistido {
  return {
    versao: 1,
    passo: 0,
    profissaoId,
    campos: {},
    locais: [],
    faturamentoFaixa: "",
    funcionarios: "",
    nomesEmpresa: ["", "", ""],
    nomeFantasia: "",
    banco: "",
    bancoOutro: "",
    capitalSocial: null,
    email: "",
    estadoCivil: "",
    regimeBens: "",
    especifico: {},
    editados: [],
    lgpd: false,
    cepConsultado: "",
    atualizadoEm: new Date().toISOString(),
  };
}

export function serializarRascunho(rascunho: RascunhoPersistido): string {
  return JSON.stringify({ ...rascunho, atualizadoEm: new Date().toISOString() });
}

export function lerRascunho(texto: string | null): RascunhoPersistido | null {
  if (!texto) return null;
  try {
    const json = JSON.parse(texto) as RascunhoPersistido;
    if (json.versao !== 1 || !json.profissaoId || !Array.isArray(json.nomesEmpresa)) return null;
    return { ...json, editados: Array.isArray(json.editados) ? json.editados : [], especifico: json.especifico ?? {} };
  } catch {
    return null;
  }
}

export function salvarRascunho(rascunho: RascunhoPersistido, storage: Pick<Storage, "setItem"> = localStorage) {
  storage.setItem(chaveRascunho(rascunho.profissaoId), serializarRascunho(rascunho));
}

export function carregarRascunho(profissaoId: string, storage: Pick<Storage, "getItem"> = localStorage): RascunhoPersistido | null {
  return lerRascunho(storage.getItem(chaveRascunho(profissaoId)));
}

export function apagarRascunho(profissaoId: string, storage: Pick<Storage, "removeItem"> = localStorage) {
  storage.removeItem(chaveRascunho(profissaoId));
}

function abrirBanco(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const pedido = indexedDB.open(BANCO, 1);
    pedido.onupgradeneeded = () => {
      if (!pedido.result.objectStoreNames.contains(LOJA)) pedido.result.createObjectStore(LOJA);
    };
    pedido.onsuccess = () => resolve(pedido.result);
    pedido.onerror = () => reject(pedido.error ?? new Error("Não foi possível guardar o arquivo neste aparelho."));
  });
}

export async function guardarArquivo(arquivo: ArquivoGuardado): Promise<void> {
  const banco = await abrirBanco();
  await new Promise<void>((resolve, reject) => {
    const tx = banco.transaction(LOJA, "readwrite");
    tx.objectStore(LOJA).put(arquivo, arquivo.tipo);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error("Falha ao guardar o arquivo."));
  });
  banco.close();
}

export async function lerArquivo(tipo: TipoDocumento): Promise<ArquivoGuardado | null> {
  const banco = await abrirBanco();
  const arquivo = await new Promise<ArquivoGuardado | null>((resolve, reject) => {
    const tx = banco.transaction(LOJA, "readonly");
    const pedido = tx.objectStore(LOJA).get(tipo);
    pedido.onsuccess = () => resolve((pedido.result as ArquivoGuardado | undefined) ?? null);
    pedido.onerror = () => reject(pedido.error ?? new Error("Falha ao ler o arquivo."));
  });
  banco.close();
  return arquivo;
}

export async function lerArquivos(): Promise<ArquivoGuardado[]> {
  const banco = await abrirBanco();
  const lista = await new Promise<ArquivoGuardado[]>((resolve, reject) => {
    const tx = banco.transaction(LOJA, "readonly");
    const pedido = tx.objectStore(LOJA).getAll();
    pedido.onsuccess = () => resolve((pedido.result as ArquivoGuardado[] | undefined) ?? []);
    pedido.onerror = () => reject(pedido.error ?? new Error("Falha ao ler os arquivos."));
  });
  banco.close();
  return lista;
}

export async function apagarArquivos(): Promise<void> {
  const banco = await abrirBanco();
  await new Promise<void>((resolve, reject) => {
    const tx = banco.transaction(LOJA, "readwrite");
    tx.objectStore(LOJA).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error("Falha ao apagar os arquivos."));
  });
  banco.close();
}
