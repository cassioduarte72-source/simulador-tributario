import type { ProfissaoColeta } from "./types";

/**
 * Ficha do dentista no mesmo formato da educação física.
 * Ainda não entra na coleta tributária: o cadastro de empresa é quem usa.
 * Médico (CRM) entra depois, como arquivo irmão.
 */
export const dentista: ProfissaoColeta = {
  id: "dentista",
  nome: "Dentista",
  resumo: "Consultório, clínicas e aula.",
  professionId: "dentista",
  serviceCode: "4.12",
  issFixoCategory: "liberal",
  registro: {
    conselho: "CRO",
    label: "Número do CRO",
    ajuda: "Como na carteira, com a UF. Ex.: 12345/BA.",
    obrigatorio: true,
  },
  atuacoes: [
    {
      id: "consultorio",
      label: "Consultório próprio",
      ajuda: "Sala no seu nome.",
    },
    {
      id: "clinicas",
      label: "Clínicas de terceiros",
      ajuda: "Atendimento em clínica de outra pessoa.",
    },
    {
      id: "aulas",
      label: "Aulas",
      ajuda: "Como CLT ou como prestadora.",
    },
  ],
};
