import type { FormaEducacaoFisica } from "./types";

export const CAMPOS_DESPESA = [
  "aluguelEstudio",
  "equipamentos",
  "transporte",
  "cursos",
  "anuncios",
  "aplicativos",
] as const;

export type CampoDespesa = (typeof CAMPOS_DESPESA)[number];

export const ROTULOS_DESPESA: Record<CampoDespesa, { label: string; ajuda: string }> = {
  aluguelEstudio: { label: "Aluguel ou estúdio", ajuda: "Sala, box, condomínio e IPTU da atividade." },
  equipamentos: { label: "Equipamentos", ajuda: "Parcela ou média mensal do que você usa no trabalho." },
  transporte: { label: "Transporte", ajuda: "Deslocamento até aluno ou academia." },
  cursos: { label: "Cursos", ajuda: "Formação ligada à atividade, em média por mês." },
  anuncios: { label: "Anúncios", ajuda: "Impulsionamento e anúncios pagos." },
  aplicativos: { label: "Aplicativos", ajuda: "Apps de treino, agenda e pagamento profissional." },
};

export interface PlanosRascunho {
  abrirEstudio: boolean;
  contratarProfissionais: boolean;
  financiamentoComprovacaoRenda: boolean;
  aposentadoriaComprovacaoRenda: boolean;
  nenhum: boolean;
}

export interface Rascunho {
  nome: string;
  whatsapp: string;
  email: string;
  cidade: string;
  uf: string;
  registro: string;
  vinculo: "" | "nenhum" | "clt" | "servidor";
  salario: number | null;
  dependentes: number | null;
  formas: string[];
  academiasQtd: number | null;
  academiaValores: (number | null)[];
  documentoAcademia: "" | "nf" | "rpa" | "varia" | "nao-sei";
  alunosQtd: number | null;
  ticket: number | null;
  pagador: "" | "somente-pf" | "tambem-pj";
  percentualPj: "" | "25" | "50" | "75" | "100" | "nao-sei";
  receitaMedia: number | null;
  sazonalidade: "" | "sim" | "nao";
  expectativa2027: number | null;
  carneLeao: "" | "sim" | "nao" | "nao-sei";
  pagaInss: "" | "sim" | "nao";
  inssValor: number | null;
  iss: "" | "sim" | "nao" | "nao-sei";
  retem: "" | "sim" | "nao" | "nao-sei";
  despesas: Record<CampoDespesa, number | null>;
  equipe: "" | "nao" | "tem" | "pretende";
  planos: PlanosRascunho;
  lgpd: boolean;
}

export const PASSOS = [
  { id: "identificacao", titulo: "Identificação" },
  { id: "atuacao", titulo: "Atuação" },
  { id: "receita", titulo: "Receita e tributos" },
  { id: "despesas", titulo: "Despesas e envio" },
] as const;

export type IndicePasso = 0 | 1 | 2 | 3;

export function rascunhoInicial(): Rascunho {
  return {
    nome: "",
    whatsapp: "",
    email: "",
    cidade: "",
    uf: "",
    registro: "",
    vinculo: "",
    salario: null,
    dependentes: null,
    formas: [],
    academiasQtd: null,
    academiaValores: [],
    documentoAcademia: "",
    alunosQtd: null,
    ticket: null,
    pagador: "",
    percentualPj: "",
    receitaMedia: null,
    sazonalidade: "",
    expectativa2027: null,
    carneLeao: "",
    pagaInss: "",
    inssValor: null,
    iss: "",
    retem: "",
    despesas: {
      aluguelEstudio: null,
      equipamentos: null,
      transporte: null,
      cursos: null,
      anuncios: null,
      aplicativos: null,
    },
    equipe: "",
    planos: {
      abrirEstudio: false,
      contratarProfissionais: false,
      financiamentoComprovacaoRenda: false,
      aposentadoriaComprovacaoRenda: false,
      nenhum: false,
    },
    lgpd: false,
  };
}

export function formaConhecida(id: string): id is FormaEducacaoFisica {
  return id === "personal" || id === "aulas-academia" || id === "consultoria-online" || id === "estudio-proprio";
}

export const FAIXAS_PJ = [
  { id: "25", label: "25% da receita" },
  { id: "50", label: "50% da receita" },
  { id: "75", label: "75% da receita" },
  { id: "100", label: "100% da receita" },
  { id: "nao-sei", label: "Não sei dizer" },
] as const;
