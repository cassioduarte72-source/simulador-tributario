export const VERSAO_CADASTRO = "1" as const;
export const ORIGEM_CADASTRO = "foco-cadastro-empresa" as const;

export const TEXTO_LGPD_CADASTRO =
  "Autorizo a Foco Contabilidade Digital a usar estes dados e documentos somente para abrir e regularizar a empresa. Eles não serão usados para outra finalidade.";

export type TipoDocumento =
  | "identidade"
  | "conselho"
  | "comprovante-residencia"
  | "iptu-ou-contrato"
  | "certidao-casamento";

export type Confianca = "alta" | "baixa";
export type ProvedorExtracao = "mock" | "remoto";

export interface CampoLido {
  valor: string;
  confianca: Confianca;
}

export type CamposExtraidos = Partial<{
  nome: CampoLido;
  cpf: CampoLido;
  rg: CampoLido;
  orgaoEmissor: CampoLido;
  dataNascimento: CampoLido;
  filiacao: CampoLido;
  naturalidade: CampoLido;
  cep: CampoLido;
  logradouro: CampoLido;
  numero: CampoLido;
  complemento: CampoLido;
  bairro: CampoLido;
  cidade: CampoLido;
  uf: CampoLido;
  conselhoNumero: CampoLido;
  conselhoUf: CampoLido;
  inscricaoImobiliaria: CampoLido;
}>;

export type ChaveCampo = keyof CamposExtraidos;

export interface ResultadoExtracao {
  provedor: ProvedorExtracao;
  campos: CamposExtraidos;
}

export interface ArquivoMeta {
  tipo: TipoDocumento;
  nome: string;
  mime: string;
  tamanho: number;
  provedor: ProvedorExtracao | null;
}

export interface EnderecoViaCep {
  cep: string;
  logradouro: string;
  bairro: string;
  cidade: string;
  uf: string;
}

export type LocalAtendimento = "proprio" | "terceiros" | "online";
export type FaixaFaturamento = "ate-5" | "5-10" | "10-20" | "20-40" | "acima-40";
export type FaixaFuncionarios = "nenhum" | "1-2" | "3-ou-mais";
export type EstadoCivil = "solteiro" | "casado" | "uniao-estavel" | "divorciado" | "viuvo";
export type RegimeBens = "comunhao-parcial" | "comunhao-universal" | "separacao-total" | "participacao-final";

export interface PerguntaFicha {
  id: string;
  titulo: string;
  ajuda?: string;
  tipo: "sim-nao" | "unica" | "multipla";
  opcoes: readonly { id: string; label: string; ajuda?: string }[];
}

export interface FichaCadastro {
  id: string;
  nome: string;
  resumo: string;
  conselho: string;
  registroLabel: string;
  /** Ids da ficha de coleta, quando a pergunta reaproveita as opções de atuação. */
  professionId: string;
  serviceCode: string;
  perguntas: readonly PerguntaFicha[];
}

export interface CadastroPayload {
  versao: typeof VERSAO_CADASTRO;
  origem: typeof ORIGEM_CADASTRO;
  protocolo: string;
  enviadoEm: string;
  profissao: {
    id: string;
    nome: string;
    conselho: string;
    professionId: string;
    serviceCode: string;
  };
  documentos: ArquivoMeta[];
  revisao: {
    nome: string;
    cpf: string;
    rg: string;
    orgaoEmissor: string;
    dataNascimento: string;
    filiacao: string;
    naturalidade: string;
    endereco: {
      cep: string;
      logradouro: string;
      numero: string;
      complemento: string;
      bairro: string;
      cidade: string;
      uf: string;
    };
    conselho: { numero: string; uf: string };
    inscricaoImobiliaria: string;
    confianca: Partial<Record<ChaveCampo, Confianca>>;
  };
  viacep: { consultado: boolean; cep: string; encontrado: boolean };
  perguntas: {
    locais: LocalAtendimento[];
    faturamentoFaixa: FaixaFaturamento;
    funcionarios: FaixaFuncionarios;
    nomesEmpresa: [string, string, string];
    nomeFantasia: string | null;
    banco: string;
    bancoOutro: string | null;
    capitalSocial: number;
    email: string;
    estadoCivil: EstadoCivil;
    regimeBens: RegimeBens | null;
  };
  especifico: Record<string, string | string[]>;
  consentimento: { lgpd: true; texto: string; aceitoEm: string };
  extracao: { urlConfigurada: boolean; provedor: ProvedorExtracao };
}
