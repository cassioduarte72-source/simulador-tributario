import { extrasMarcados, pedeRetencao, type ProfissaoColeta } from "./profissoes";
import { formaConhecida, type Rascunho } from "./rascunho";
import { somarReais } from "./reais";
import {
  ORIGEM_COLETA,
  TEXTO_LGPD,
  VERSAO_COLETA,
  type ColetaDados,
  type DocumentoAcademia,
  type EspecificoEducacaoFisica,
  type FormaEducacaoFisica,
  type SimNaoTalvez,
} from "./types";

function alternativa(valor: "" | SimNaoTalvez): SimNaoTalvez {
  return valor === "sim" || valor === "nao" || valor === "nao-sei" ? valor : "nao-sei";
}
import { mascararWhatsapp, whatsappE164 } from "./whatsapp";

function numero(valor: number | null, campo: string): number {
  if (valor == null || Number.isNaN(valor)) throw new Error(`Campo ${campo} vazio na montagem do JSON.`);
  return valor;
}

function especificoEducacaoFisica(rascunho: Rascunho, profissao: ProfissaoColeta): EspecificoEducacaoFisica {
  const formas = rascunho.formas.filter(formaConhecida);
  const extras = extrasMarcados(profissao, formas);
  const academias = extras.has("academias")
    ? {
        quantidade: numero(rascunho.academiasQtd, "academiasQtd"),
        valoresMensais: rascunho.academiaValores
          .slice(0, rascunho.academiasQtd ?? 0)
          .map((valor, indice) => numero(valor, `academiaValor-${indice}`)),
        documento: rascunho.documentoAcademia as DocumentoAcademia,
      }
    : null;
  const alunos = extras.has("alunos-particulares")
    ? {
        quantidade: numero(rascunho.alunosQtd, "alunosQtd"),
        ticketMedio: numero(rascunho.ticket, "ticket"),
      }
    : null;
  return {
    profissaoId: "educacao-fisica",
    formas: formas as FormaEducacaoFisica[],
    academias,
    alunosParticulares: alunos,
  };
}

/** Monta os dados do cliente. Chame só depois da validação: campo vazio lança erro. */
export function montarDados(
  rascunho: Rascunho,
  profissao: ProfissaoColeta,
  opcoes?: { agora?: Date; protocolo?: string },
): ColetaDados {
  if (profissao.id !== "educacao-fisica") {
    throw new Error(`A profissão ${profissao.id} ainda não tem montagem de JSON.`);
  }
  const agora = opcoes?.agora ?? new Date();
  const enviadoEm = agora.toISOString();
  const whatsapp = whatsappE164(rascunho.whatsapp);
  if (!whatsapp) throw new Error("WhatsApp inválido na montagem do JSON.");
  const comVinculo = rascunho.vinculo === "clt" || rascunho.vinculo === "servidor";
  const despesas = {
    aluguelEstudio: numero(rascunho.despesas.aluguelEstudio, "aluguelEstudio"),
    equipamentos: numero(rascunho.despesas.equipamentos, "equipamentos"),
    transporte: numero(rascunho.despesas.transporte, "transporte"),
    cursos: numero(rascunho.despesas.cursos, "cursos"),
    anuncios: numero(rascunho.despesas.anuncios, "anuncios"),
    aplicativos: numero(rascunho.despesas.aplicativos, "aplicativos"),
  };
  const percentual =
    rascunho.pagador === "somente-pf"
      ? 0
      : rascunho.percentualPj === "nao-sei" || !rascunho.percentualPj
        ? null
        : Number(rascunho.percentualPj);

  return {
    versao: VERSAO_COLETA,
    origem: ORIGEM_COLETA,
    protocolo: opcoes?.protocolo ?? crypto.randomUUID(),
    enviadoEm,
    profissao: {
      id: profissao.id,
      nome: profissao.nome,
      professionId: profissao.professionId,
      serviceCode: profissao.serviceCode,
      issFixoCategory: profissao.issFixoCategory,
    },
    identificacao: {
      nome: rascunho.nome.trim().replace(/\s+/g, " "),
      whatsapp,
      whatsappFormatado: mascararWhatsapp(rascunho.whatsapp),
      email: rascunho.email.trim().toLowerCase(),
      cidade: rascunho.cidade.trim().replace(/\s+/g, " "),
      uf: rascunho.uf.trim().toUpperCase(),
      conselho: profissao.registro.conselho,
      registroConselho: rascunho.registro.trim(),
      vinculo: rascunho.vinculo === "clt" || rascunho.vinculo === "servidor" ? rascunho.vinculo : "nenhum",
      salarioBruto: comVinculo ? numero(rascunho.salario, "salario") : null,
      dependentesIr: numero(rascunho.dependentes, "dependentes"),
    },
    especifico: especificoEducacaoFisica(rascunho, profissao),
    receita: {
      mediaBrutaMensal12Meses: numero(rascunho.receitaMedia, "receitaMedia"),
      sazonalidade: rascunho.sazonalidade === "sim",
      expectativaMensal2027: numero(rascunho.expectativa2027, "expectativa2027"),
      origemPagador: rascunho.pagador === "tambem-pj" ? "tambem-pj" : "somente-pf",
      percentualReceitaPj: percentual,
    },
    tributacaoAtual: {
      carneLeao: alternativa(rascunho.carneLeao),
      inssAutonomo: {
        paga: rascunho.pagaInss === "sim",
        valorMensal: rascunho.pagaInss === "sim" ? numero(rascunho.inssValor, "inssValor") : null,
      },
      issOuInscricaoAutonomo: alternativa(rascunho.iss),
      retencaoNoPagamento: pedeRetencao(profissao, rascunho.formas) ? alternativa(rascunho.retem) : "nao-se-aplica",
    },
    despesasMensais: { ...despesas, total: somarReais(Object.values(despesas)) },
    equipe: {
      funcionarioOuEstagiario:
        rascunho.equipe === "tem" || rascunho.equipe === "pretende" || rascunho.equipe === "nao" ? rascunho.equipe : "nao",
    },
    planos: {
      abrirEstudio: rascunho.planos.abrirEstudio,
      contratarProfissionais: rascunho.planos.contratarProfissionais,
      financiamentoComprovacaoRenda: rascunho.planos.financiamentoComprovacaoRenda,
      aposentadoriaComprovacaoRenda: rascunho.planos.aposentadoriaComprovacaoRenda,
    },
    consentimento: { lgpd: true, texto: TEXTO_LGPD, aceitoEm: enviadoEm },
  };
}
