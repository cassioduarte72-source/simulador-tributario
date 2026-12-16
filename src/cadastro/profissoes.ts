import { dentista } from "../coleta/profissoes/dentista";
import { educacaoFisica } from "../coleta/profissoes/educacao-fisica";
import type { FichaCadastro, PerguntaFicha } from "./types";

const SIM_NAO: PerguntaFicha["opcoes"] = [
  { id: "sim", label: "Sim" },
  { id: "nao", label: "Não" },
];

/**
 * As fichas reaproveitam nome, conselho e, na educação física, as modalidades
 * já definidas na coleta. As perguntas daqui só existem na abertura da empresa.
 */
export const FICHAS_CADASTRO: Record<string, FichaCadastro> = {
  "educacao-fisica": {
    id: educacaoFisica.id,
    nome: educacaoFisica.nome,
    resumo: educacaoFisica.resumo,
    conselho: educacaoFisica.registro.conselho,
    registroLabel: educacaoFisica.registro.label,
    professionId: educacaoFisica.professionId,
    serviceCode: educacaoFisica.serviceCode,
    perguntas: [
      {
        id: "modalidades",
        titulo: "Modalidades de atendimento",
        ajuda: "Pode marcar mais de uma. São as mesmas formas da coleta.",
        tipo: "multipla",
        opcoes: educacaoFisica.atuacoes.map((opcao) => ({ id: opcao.id, label: opcao.label, ajuda: opcao.ajuda })),
      },
      {
        id: "estudioEquipamentos",
        titulo: "Tem estúdio com equipamentos?",
        ajuda: "Aparelhos, pesos ou sala montada no seu nome.",
        tipo: "sim-nao",
        opcoes: SIM_NAO,
      },
    ],
  },
  dentista: {
    id: dentista.id,
    nome: dentista.nome,
    resumo: dentista.resumo,
    conselho: dentista.registro.conselho,
    registroLabel: dentista.registro.label,
    professionId: dentista.professionId,
    serviceCode: dentista.serviceCode,
    perguntas: [
      {
        id: "raioX",
        titulo: "Tem raio-x?",
        ajuda: "Aparelho no consultório ou na sala onde você atende.",
        tipo: "sim-nao",
        opcoes: SIM_NAO,
      },
      {
        id: "aulas",
        titulo: "Dá aulas?",
        ajuda: "Se der, diga se é com carteira assinada ou como prestadora.",
        tipo: "unica",
        opcoes: [
          { id: "clt", label: "Sim, como CLT" },
          { id: "prestadora", label: "Sim, como prestadora" },
          { id: "nao", label: "Não dou aulas" },
        ],
      },
    ],
  },
};

export function obterFicha(id: string): FichaCadastro | undefined {
  return FICHAS_CADASTRO[id];
}

export const LOCAIS = [
  { id: "proprio", label: "Consultório ou estúdio próprio", ajuda: "Sala, box ou IPTU no seu nome." },
  { id: "terceiros", label: "Clínicas ou academias de terceiros", ajuda: "Você atende no espaço de outra pessoa." },
  { id: "online", label: "Online", ajuda: "Consulta, treino ou aula à distância." },
] as const;

export const FAIXAS_FATURAMENTO = [
  { id: "ate-5", label: "Até R$ 5 mil" },
  { id: "5-10", label: "R$ 5 a 10 mil" },
  { id: "10-20", label: "R$ 10 a 20 mil" },
  { id: "20-40", label: "R$ 20 a 40 mil" },
  { id: "acima-40", label: "Acima de R$ 40 mil" },
] as const;

export const FAIXAS_FUNCIONARIOS = [
  { id: "nenhum", label: "Nenhum" },
  { id: "1-2", label: "1 ou 2" },
  { id: "3-ou-mais", label: "3 ou mais" },
] as const;

export const BANCOS = [
  { id: "nubank", label: "Nubank" },
  { id: "inter", label: "Inter" },
  { id: "itau", label: "Itaú" },
  { id: "bradesco", label: "Bradesco" },
  { id: "santander", label: "Santander" },
  { id: "bb", label: "Banco do Brasil" },
  { id: "caixa", label: "Caixa" },
  { id: "c6", label: "C6" },
  { id: "outro", label: "Outro" },
] as const;

export const ESTADOS_CIVIS = [
  { id: "solteiro", label: "Solteiro" },
  { id: "casado", label: "Casado" },
  { id: "uniao-estavel", label: "União estável" },
  { id: "divorciado", label: "Divorciado" },
  { id: "viuvo", label: "Viúvo" },
] as const;

export const REGIMES = [
  { id: "comunhao-parcial", label: "Comunhão parcial" },
  { id: "comunhao-universal", label: "Comunhão universal" },
  { id: "separacao-total", label: "Separação total" },
  { id: "participacao-final", label: "Participação final nos aquestos" },
] as const;

export const SUGESTOES_CAPITAL = [5000, 7500, 10000] as const;
