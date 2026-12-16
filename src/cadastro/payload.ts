import type { ArquivoGuardado, RascunhoPersistido } from "./armazen";
import { mascararCep } from "./cep";
import { mascararCpf } from "./cpf";
import type { FichaCadastro, CadastroPayload, ChaveCampo, EstadoCivil, FaixaFaturamento, FaixaFuncionarios, LocalAtendimento, ProvedorExtracao, RegimeBens } from "./types";
import { ORIGEM_CADASTRO, TEXTO_LGPD_CADASTRO, VERSAO_CADASTRO } from "./types";

function valor(rascunho: RascunhoPersistido, chave: ChaveCampo): string {
  return rascunho.campos[chave]?.valor?.trim() ?? "";
}

export function montarPayload(
  rascunho: RascunhoPersistido,
  ficha: FichaCadastro,
  arquivos: ArquivoGuardado[],
  opcoes: { agora?: Date; protocolo?: string; urlExtracao?: string; provedor: ProvedorExtracao; cepEncontrado: boolean },
): CadastroPayload {
  const agora = opcoes.agora ?? new Date();
  const enviadoEm = agora.toISOString();
  const confianca: CadastroPayload["revisao"]["confianca"] = {};
  for (const chave of Object.keys(rascunho.campos) as ChaveCampo[]) {
    const campo = rascunho.campos[chave];
    if (campo) confianca[chave] = campo.confianca;
  }
  return {
    versao: VERSAO_CADASTRO,
    origem: ORIGEM_CADASTRO,
    protocolo: opcoes.protocolo ?? crypto.randomUUID(),
    enviadoEm,
    profissao: {
      id: ficha.id,
      nome: ficha.nome,
      conselho: ficha.conselho,
      professionId: ficha.professionId,
      serviceCode: ficha.serviceCode,
    },
    documentos: arquivos.map((arquivo) => ({
      tipo: arquivo.tipo,
      nome: arquivo.nome,
      mime: arquivo.mime,
      tamanho: arquivo.tamanho,
      provedor: opcoes.provedor,
    })),
    revisao: {
      nome: valor(rascunho, "nome"),
      cpf: mascararCpf(valor(rascunho, "cpf")),
      rg: valor(rascunho, "rg"),
      orgaoEmissor: valor(rascunho, "orgaoEmissor"),
      dataNascimento: valor(rascunho, "dataNascimento"),
      filiacao: valor(rascunho, "filiacao"),
      naturalidade: valor(rascunho, "naturalidade"),
      endereco: {
        cep: mascararCep(valor(rascunho, "cep")),
        logradouro: valor(rascunho, "logradouro"),
        numero: valor(rascunho, "numero"),
        complemento: valor(rascunho, "complemento"),
        bairro: valor(rascunho, "bairro"),
        cidade: valor(rascunho, "cidade"),
        uf: valor(rascunho, "uf").toUpperCase(),
      },
      conselho: { numero: valor(rascunho, "conselhoNumero"), uf: valor(rascunho, "conselhoUf").toUpperCase() },
      inscricaoImobiliaria: valor(rascunho, "inscricaoImobiliaria"),
      confianca,
    },
    viacep: {
      consultado: rascunho.cepConsultado.replace(/\D/g, "").length === 8,
      cep: mascararCep(rascunho.cepConsultado || valor(rascunho, "cep")),
      encontrado: opcoes.cepEncontrado,
    },
    perguntas: {
      locais: rascunho.locais as LocalAtendimento[],
      faturamentoFaixa: rascunho.faturamentoFaixa as FaixaFaturamento,
      funcionarios: rascunho.funcionarios as FaixaFuncionarios,
      nomesEmpresa: [rascunho.nomesEmpresa[0].trim(), rascunho.nomesEmpresa[1].trim(), rascunho.nomesEmpresa[2].trim()],
      nomeFantasia: rascunho.nomeFantasia.trim() || null,
      banco: rascunho.banco,
      bancoOutro: rascunho.banco === "outro" ? rascunho.bancoOutro.trim() : null,
      capitalSocial: rascunho.capitalSocial ?? 0,
      email: rascunho.email.trim().toLowerCase(),
      estadoCivil: rascunho.estadoCivil as EstadoCivil,
      regimeBens: rascunho.regimeBens ? (rascunho.regimeBens as RegimeBens) : null,
    },
    especifico: rascunho.especifico,
    consentimento: { lgpd: true, texto: TEXTO_LGPD_CADASTRO, aceitoEm: enviadoEm },
    extracao: { urlConfigurada: Boolean(opcoes.urlExtracao?.trim()), provedor: opcoes.provedor },
  };
}
