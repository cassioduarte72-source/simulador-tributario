import type { ProfissaoColeta } from "./types";

/**
 * Primeiro caso da coleta. Médico e criador de conteúdo entram como
 * arquivos irmãos nesta pasta, com o mesmo formato de ficha.
 */
export const educacaoFisica: ProfissaoColeta = {
  id: "educacao-fisica",
  nome: "Profissional de educação física",
  resumo: "Personal, aulas em academia, consultoria online ou estúdio próprio.",
  professionId: "educacao-fisica",
  serviceCode: "6.04",
  issFixoCategory: "liberal",
  registro: {
    conselho: "CREF",
    label: "Número do CREF",
    ajuda: "Como no documento, com a UF. Ex.: 012345-G/BA.",
    obrigatorio: true,
  },
  atuacoes: [
    {
      id: "personal",
      label: "Personal trainer",
      ajuda: "Alunos particulares, avulsos ou em pacote.",
      extras: ["alunos-particulares"],
    },
    {
      id: "aulas-academia",
      label: "Aulas em academia",
      ajuda: "Contrato ou hora-aula em uma ou mais academias.",
      extras: ["academias"],
      perguntaRetencao: true,
    },
    {
      id: "consultoria-online",
      label: "Consultoria online",
      ajuda: "Treino, planilha ou acompanhamento à distância.",
    },
    {
      id: "estudio-proprio",
      label: "Estúdio próprio",
      ajuda: "Sala ou box no seu nome, mesmo que alugado.",
    },
  ],
};
