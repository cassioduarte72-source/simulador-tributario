/**
 * Contrato do JSON que o formulário entrega ao painel da Foco.
 * Versão 1. Campos gerais ficam fora de `especifico`.
 * Cada profissão preenche `especifico` com as perguntas dela.
 */

export const VERSAO_COLETA = "1" as const;
export const ORIGEM_COLETA = "foco-coleta-cliente" as const;

export const TEXTO_LGPD =
  "Autorizo a Foco Contabilidade Digital a usar estes dados somente para a análise de pessoa física e pessoa jurídica. Eles não serão usados para outra finalidade.";

export type Vinculo = "nenhum" | "clt" | "servidor";
export type SimNao = "sim" | "nao";
export type SimNaoTalvez = SimNao | "nao-sei";
export type OrigemPagador = "somente-pf" | "tambem-pj";
export type DocumentoAcademia = "nf" | "rpa" | "varia" | "nao-sei";
export type EquipeSituacao = "nao" | "tem" | "pretende";
export type FormaEducacaoFisica = "personal" | "aulas-academia" | "consultoria-online" | "estudio-proprio";

export interface ProfissaoSnapshot {
  id: string;
  nome: string;
  /** Id da profissão no motor (`src/engine`). */
  professionId: string;
  /** Subitem da LC nº 116/2003 usado na prévia. */
  serviceCode: string;
  issFixoCategory: "liberal" | "nao-superior" | "mercadoria";
}

export interface IdentificacaoColeta {
  nome: string;
  /** E.164 brasileiro, com DDI 55. */
  whatsapp: string;
  whatsappFormatado: string;
  email: string;
  cidade: string;
  uf: string;
  conselho: string;
  registroConselho: string;
  vinculo: Vinculo;
  /** Bruto mensal. Null quando não há CLT nem cargo público. */
  salarioBruto: number | null;
  dependentesIr: number;
}

export interface AcademiasColeta {
  quantidade: number;
  valoresMensais: number[];
  documento: DocumentoAcademia;
}

export interface AlunosParticularesColeta {
  quantidade: number;
  ticketMedio: number;
}

/** Perguntas que só existem para o profissional de educação física. */
export interface EspecificoEducacaoFisica {
  profissaoId: "educacao-fisica";
  formas: FormaEducacaoFisica[];
  academias: AcademiasColeta | null;
  alunosParticulares: AlunosParticularesColeta | null;
}

export interface ReceitaColeta {
  mediaBrutaMensal12Meses: number;
  sazonalidade: boolean;
  expectativaMensal2027: number;
  origemPagador: OrigemPagador;
  /**
   * 0 a 100. Zero quando a origem é só pessoa física.
   * Null quando a pessoa recebe de PJ e não soube estimar a fatia.
   */
  percentualReceitaPj: number | null;
}

export interface TributacaoAtualColeta {
  carneLeao: SimNaoTalvez;
  inssAutonomo: { paga: boolean; valorMensal: number | null };
  issOuInscricaoAutonomo: SimNaoTalvez;
  /** Retenção no pagamento da academia. `nao-se-aplica` quando não há academia. */
  retencaoNoPagamento: SimNaoTalvez | "nao-se-aplica";
}

export interface DespesasMensaisColeta {
  aluguelEstudio: number;
  equipamentos: number;
  transporte: number;
  cursos: number;
  anuncios: number;
  aplicativos: number;
  total: number;
}

export interface PlanosColeta {
  abrirEstudio: boolean;
  contratarProfissionais: boolean;
  financiamentoComprovacaoRenda: boolean;
  aposentadoriaComprovacaoRenda: boolean;
}

export interface ColetaDados {
  versao: typeof VERSAO_COLETA;
  origem: typeof ORIGEM_COLETA;
  protocolo: string;
  enviadoEm: string;
  profissao: ProfissaoSnapshot;
  identificacao: IdentificacaoColeta;
  especifico: EspecificoEducacaoFisica;
  receita: ReceitaColeta;
  tributacaoAtual: TributacaoAtualColeta;
  despesasMensais: DespesasMensaisColeta;
  equipe: { funcionarioOuEstagiario: EquipeSituacao };
  planos: PlanosColeta;
  consentimento: { lgpd: true; texto: string; aceitoEm: string };
}

export interface TodoMapeamento {
  marcacao: "TODO";
  campo: string;
  motivo: string;
}

export interface MapeamentoJson {
  motor: "simulate";
  /** Entrada do motor, ou null quando a prévia não rodou. */
  entrada: Record<string, unknown> | null;
  todos: TodoMapeamento[];
  premissas: string[];
  bloqueios: string[];
}

export interface RegimePrevia {
  id: "pf" | "mei" | "simples" | "lp";
  titulo: string;
  disponivel: boolean;
  motivo: string;
  liquidoAnual: number;
  liquidoMensal: number;
}

export interface ResultadoPreliminar {
  calculado: boolean;
  anoReferencia: number;
  avisos: string[];
  recomendacao: { id: string; titulo: string; texto: string } | null;
  regimes: RegimePrevia[];
  enquadramento: { anexo: string | null; proLaboreMensal: number; fatorR: number | null } | null;
}

export interface Enriquecimento {
  mapeamento: MapeamentoJson | null;
  resultadoPreliminar: ResultadoPreliminar | null;
}

export interface ColetaPayload extends ColetaDados {
  mapeamento: MapeamentoJson | null;
  resultadoPreliminar: ResultadoPreliminar | null;
}
