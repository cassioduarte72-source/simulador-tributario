import { validarEmail } from "../coleta/validacao";
import type { RascunhoPersistido } from "./armazen";
import { digitosCep } from "./cep";
import { cpfValido } from "./cpf";
import type { FichaCadastro, TipoDocumento } from "./types";

export type Erros = Record<string, string>;

const TIPOS_BASE: TipoDocumento[] = ["identidade", "conselho", "comprovante-residencia"];

function apontar(erros: Erros, chave: string, mensagem: string | null) {
  if (mensagem) erros[chave] = mensagem;
}

export function pedeLocalProprio(locais: readonly string[]): boolean {
  return locais.includes("proprio");
}

export function pedeCertidao(estadoCivil: string): boolean {
  return estadoCivil === "casado";
}

export function pedeRegime(estadoCivil: string): boolean {
  return estadoCivil === "casado" || estadoCivil === "uniao-estavel";
}

export function validarDocumentos(presentes: readonly TipoDocumento[], rascunho: RascunhoPersistido): Erros {
  const erros: Erros = {};
  const tem = new Set(presentes);
  if (!tem.has("identidade")) apontar(erros, "identidade", "Envie a CNH ou o RG.");
  if (!tem.has("conselho")) apontar(erros, "conselho", "Envie a carteira do conselho.");
  if (!tem.has("comprovante-residencia")) apontar(erros, "comprovante-residencia", "Envie o comprovante de endereço da sua casa.");
  if (pedeLocalProprio(rascunho.locais) && !tem.has("iptu-ou-contrato")) {
    apontar(erros, "iptu-ou-contrato", "Com local próprio, envie o IPTU ou o contrato.");
  }
  if (pedeCertidao(rascunho.estadoCivil) && !tem.has("certidao-casamento")) {
    apontar(erros, "certidao-casamento", "Envie a certidão de casamento.");
  }
  return erros;
}

export function validarPerguntas(rascunho: RascunhoPersistido, ficha: FichaCadastro): Erros {
  const erros: Erros = {};
  apontar(erros, "locais", rascunho.locais.length ? null : "Marque onde você atende. Pode ser mais de um.");
  apontar(erros, "faturamento", rascunho.faturamentoFaixa ? null : "Escolha a faixa de faturamento.");
  apontar(erros, "funcionarios", rascunho.funcionarios ? null : "Informe quantos funcionários.");
  rascunho.nomesEmpresa.forEach((nome, indice) => {
    apontar(erros, `nome-${indice}`, nome.trim().length >= 2 ? null : "Escreva uma opção de nome.");
  });
  apontar(erros, "banco", rascunho.banco ? null : "Escolha o banco da conta PJ.");
  if (rascunho.banco === "outro") {
    apontar(erros, "bancoOutro", rascunho.bancoOutro.trim().length >= 2 ? null : "Escreva o nome do banco.");
  }
  apontar(
    erros,
    "capital",
    rascunho.capitalSocial != null && rascunho.capitalSocial > 0 ? null : "Informe o capital social. A sugestão fica entre R$ 5.000 e R$ 10.000.",
  );
  apontar(erros, "email", validarEmail(rascunho.email));
  apontar(erros, "estadoCivil", rascunho.estadoCivil ? null : "Informe o estado civil.");
  if (pedeRegime(rascunho.estadoCivil)) {
    apontar(erros, "regimeBens", rascunho.regimeBens ? null : "Informe o regime de bens.");
  }
  for (const pergunta of ficha.perguntas) {
    const valor = rascunho.especifico[pergunta.id];
    const vazio = Array.isArray(valor) ? valor.length === 0 : !valor;
    apontar(erros, pergunta.id, vazio ? "Escolha uma resposta." : null);
  }
  return erros;
}

export function validarRevisao(rascunho: RascunhoPersistido, presentes: readonly TipoDocumento[]): Erros {
  const erros: Erros = {};
  const campo = (chave: string) => rascunho.campos[chave as keyof typeof rascunho.campos]?.valor?.trim() ?? "";
  apontar(erros, "nome", campo("nome").length >= 5 && campo("nome").includes(" ") ? null : "Confira o nome completo.");
  apontar(erros, "cpf", cpfValido(campo("cpf")) ? null : "CPF inválido. Confira os dígitos.");
  apontar(erros, "rg", campo("rg").length >= 4 ? null : "Confira o RG.");
  apontar(erros, "dataNascimento", /^\d{4}-\d{2}-\d{2}$/.test(campo("dataNascimento")) ? null : "Confira a data de nascimento.");
  apontar(erros, "cep", digitosCep(campo("cep")).length === 8 ? null : "Confira o CEP.");
  apontar(erros, "logradouro", campo("logradouro").length >= 3 ? null : "Confira o logradouro.");
  apontar(erros, "numero", campo("numero") ? null : "Informe o número do endereço.");
  apontar(erros, "cidade", campo("cidade").length >= 2 ? null : "Confira a cidade.");
  apontar(erros, "uf", /^[A-Z]{2}$/.test(campo("uf").toUpperCase()) ? null : "Confira a UF.");
  apontar(erros, "conselhoNumero", campo("conselhoNumero").length >= 3 ? null : "Confira o número do conselho.");
  apontar(erros, "conselhoUf", /^[A-Z]{2}$/.test(campo("conselhoUf").toUpperCase()) ? null : "Confira a UF do conselho.");
  if (pedeLocalProprio(rascunho.locais) || presentes.includes("iptu-ou-contrato")) {
    apontar(erros, "inscricaoImobiliaria", campo("inscricaoImobiliaria").length >= 3 ? null : "Confira a inscrição imobiliária.");
  }
  apontar(erros, "lgpd", rascunho.lgpd ? null : "É preciso autorizar o uso dos dados e documentos.");
  return erros;
}

export function documentosObrigatorios(rascunho: RascunhoPersistido): TipoDocumento[] {
  const lista = [...TIPOS_BASE];
  if (pedeLocalProprio(rascunho.locais)) lista.push("iptu-ou-contrato");
  if (pedeCertidao(rascunho.estadoCivil)) lista.push("certidao-casamento");
  return lista;
}
