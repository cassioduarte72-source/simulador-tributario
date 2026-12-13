/**
 * Constantes de 2026.
 *
 * Cada bloco cita a fonte usada. Onde o número não foi confirmado no texto
 * oficial, `estimate: true` e um TODO. Esses campos ficam editáveis na tela.
 *
 * Revisar todo ano (ver README): salário mínimo, teto e faixas do INSS,
 * tabela e redutor do IRPF, DAS-MEI, ISS fixo de Salvador, alíquota de
 * referência do IBS/CBS e o limite do MEI se a lei mudar.
 */

import { roundMoney } from "../engine/money";

export const TAX_YEAR = 2026;

/** Decreto nº 12.797/2025, citado na notícia do Simples Nacional de 02/01/2026. */
export const MINIMUM_WAGE = 1621;

/**
 * Portaria Interministerial MPS/MF nº 13, de 09/01/2026, art. 2º.
 * Teto do salário de contribuição a partir de janeiro de 2026.
 */
export const INSS_CEILING = 8475.55;

/**
 * Faixas progressivas do segurado empregado.
 * Portaria Interministerial MPS/MF nº 13/2026, art. 7º e Anexo II.
 * Confirmadas na tabela do INSS atualizada em 13/01/2026.
 */
export const INSS_EMPLOYEE_BANDS = [
  { upTo: 1621, rate: 0.075 },
  { upTo: 2902.84, rate: 0.09 },
  { upTo: 4354.27, rate: 0.12 },
  { upTo: 8475.55, rate: 0.14 },
] as const;

/**
 * Contribuinte individual.
 * Lei nº 8.212/1991, art. 21 (20%).
 * Retenção de 11% quando o serviço é prestado a empresa: Lei nº 10.666/2003, art. 4º.
 * Plano simplificado de 11% sobre o mínimo e MEI de 5%: tabela do INSS (competência jan/2026).
 * O simulador NÃO usa o plano simplificado de 11% sobre o mínimo: ele não conta para
 * aposentadoria por tempo de contribuição. O 11% do simulador é só a retenção da PJ.
 */
export const INSS_CI_RATE_PF = 0.2;
export const INSS_CI_RATE_RETAINED_BY_PJ = 0.11;
export const INSS_PARTNER_RATE = 0.11;
/** CPP patronal fora do Simples (Lucro Presumido e Anexo IV). Lei nº 8.212/1991, art. 22, I. */
export const CPP_PATRONAL_RATE = 0.2;

/**
 * Tabela progressiva mensal a partir de janeiro de 2026.
 * Receita Federal, "Tributação de 2026". Lei nº 15.191/2025.
 */
export const IRPF_MONTHLY_BRACKETS = [
  { upTo: 2428.8, rate: 0, deduction: 0 },
  { upTo: 2826.65, rate: 0.075, deduction: 182.16 },
  { upTo: 3751.05, rate: 0.15, deduction: 394.16 },
  { upTo: 4664.68, rate: 0.225, deduction: 675.49 },
  { upTo: Number.POSITIVE_INFINITY, rate: 0.275, deduction: 908.73 },
] as const;

/** Limite mensal do desconto simplificado. Receita Federal, Tributação de 2026. */
export const IRPF_MONTHLY_SIMPLIFIED_DEDUCTION = 607.2;

/**
 * Redução mensal da Lei nº 15.270/2025 (Lei nº 9.250/1995, art. 3º-A).
 * A redução incide sobre os rendimentos tributáveis brutos, não sobre a base já deduzida.
 * Exemplos da Receita Federal: no salário de R$ 6.000 a redução é R$ 179,75.
 */
export const IRPF_MONTHLY_REDUCTION = {
  fullUntil: 5000,
  fullCap: 312.89,
  phaseOutUntil: 7350,
  phaseOutBase: 978.62,
  phaseOutCoefficient: 0.133145,
} as const;

/**
 * Tabela progressiva anual. Exercício 2027, ano-calendário 2026.
 * Receita Federal, Tributação de 2026.
 */
export const IRPF_ANNUAL_BRACKETS = [
  { upTo: 29145.6, rate: 0, deduction: 0 },
  { upTo: 33919.8, rate: 0.075, deduction: 2185.92 },
  { upTo: 45012.6, rate: 0.15, deduction: 4729.91 },
  { upTo: 55976.16, rate: 0.225, deduction: 8105.85 },
  { upTo: Number.POSITIVE_INFINITY, rate: 0.275, deduction: 10904.66 },
] as const;

/**
 * Desconto simplificado anual a partir do ano-calendário 2026.
 * Lei nº 15.270/2025, que altera o art. 10, X, da Lei nº 9.250/1995.
 * Receita Federal, Tributação de 2026: R$ 17.640,00.
 */
export const IRPF_ANNUAL_SIMPLIFIED_DEDUCTION = 17640;

/** Lei nº 9.250/1995, art. 11-A, incluído pela Lei nº 15.270/2025. */
export const IRPF_ANNUAL_REDUCTION = {
  fullUntil: 60000,
  fullCap: 2694.15,
  phaseOutUntil: 88200,
  phaseOutBase: 8429.73,
  phaseOutCoefficient: 0.095575,
} as const;

/**
 * Lucros e dividendos. Lei nº 9.250/1995, art. 6º-A, incluído pela Lei nº 15.270/2025.
 * Acima de R$ 50.000 no mês, da mesma PJ para a mesma PF, a retenção de 10% incide
 * sobre o TOTAL pago no mês, não só sobre o excedente.
 * Resultados até 2025 aprovados até 31/12/2025 ficam de fora (art. 6º-A, § 3º).
 */
export const DIVIDEND_MONTHLY_THRESHOLD = 50000;
export const DIVIDEND_WITHHOLDING_RATE = 0.1;

/**
 * Tributação mínima anual da PF de alta renda. Lei nº 9.250/1995, art. 16-A.
 * O redutor do art. 16-B NÃO é calculado aqui.
 */
export const MINIMUM_TAX_ANNUAL = {
  startsAbove: 600000,
  fullRateFrom: 1200000,
  fullRate: 0.1,
} as const;

/** LC nº 123/2006, art. 18, §§ 5º-J e 5º-M. */
export const FATOR_R = 0.28;

/** LC nº 123/2006, art. 3º: ME até R$ 360.000; EPP até R$ 4.800.000. */
export const SIMPLES_ANNUAL_LIMIT = 4_800_000;
export const ME_ANNUAL_LIMIT = 360_000;

/**
 * LC nº 123/2006, art. 18-A. Limite de 2026.
 * A LC nº 238/2026 prevê aumento em 2027/2028, condicionado à lei orçamentária.
 * Este simulador usa o limite vigente em 2026.
 */
export const MEI_ANNUAL_LIMIT = 81000;

/**
 * DAS-MEI 2026.
 * Notícia do Portal do Simples Nacional de 02/01/2026:
 * INSS = 5% do salário mínimo (Decreto nº 12.797/2025);
 * ISS R$ 5,00 e ICMS R$ 1,00 (LC nº 123/2006, art. 18-A, § 3º, V).
 */
export const MEI_DAS = {
  inss: roundMoney(MINIMUM_WAGE * 0.05),
  iss: 5,
  icms: 1,
} as const;

/**
 * Anexo III, IV e V na redação da LC nº 155/2016, vigência 01/01/2018,
 * texto compilado da LC nº 123/2006 no Planalto.
 * A LC nº 227/2026 reescreve a partilha (PIS/COFINS → CBS/IBS) na transição.
 * O DAS de 2026 ainda inclui PIS e COFINS. As alíquotas nominais e as parcelas
 * a deduzir abaixo são as da redação de 2018, que continuam a base do cálculo
 * enquanto PIS/COFINS integram o documento. Na 6ª faixa o ISS fica fora do DAS.
 */
export interface SimplesBracket {
  upTo: number;
  nominal: number;
  deduction: number;
  /** ISS recolhido fora do DAS (6ª faixa). */
  issOutside: boolean;
}

export const ANEXO_III: readonly SimplesBracket[] = [
  { upTo: 180_000, nominal: 0.06, deduction: 0, issOutside: false },
  { upTo: 360_000, nominal: 0.112, deduction: 9_360, issOutside: false },
  { upTo: 720_000, nominal: 0.135, deduction: 17_640, issOutside: false },
  { upTo: 1_800_000, nominal: 0.16, deduction: 35_640, issOutside: false },
  { upTo: 3_600_000, nominal: 0.21, deduction: 125_640, issOutside: false },
  { upTo: 4_800_000, nominal: 0.33, deduction: 648_000, issOutside: true },
];

export const ANEXO_IV: readonly SimplesBracket[] = [
  { upTo: 180_000, nominal: 0.045, deduction: 0, issOutside: false },
  { upTo: 360_000, nominal: 0.09, deduction: 8_100, issOutside: false },
  { upTo: 720_000, nominal: 0.102, deduction: 12_420, issOutside: false },
  { upTo: 1_800_000, nominal: 0.14, deduction: 39_780, issOutside: false },
  { upTo: 3_600_000, nominal: 0.22, deduction: 183_780, issOutside: false },
  { upTo: 4_800_000, nominal: 0.33, deduction: 828_000, issOutside: true },
];

export const ANEXO_V: readonly SimplesBracket[] = [
  { upTo: 180_000, nominal: 0.155, deduction: 0, issOutside: false },
  { upTo: 360_000, nominal: 0.18, deduction: 4_500, issOutside: false },
  { upTo: 720_000, nominal: 0.195, deduction: 9_900, issOutside: false },
  { upTo: 1_800_000, nominal: 0.205, deduction: 17_100, issOutside: false },
  { upTo: 3_600_000, nominal: 0.23, deduction: 62_100, issOutside: false },
  { upTo: 4_800_000, nominal: 0.305, deduction: 540_000, issOutside: true },
];

/**
 * Lucro presumido de serviços.
 * Lei nº 9.249/1995, art. 15, § 1º, III, "a" (IRPJ 32%, exceto serviço hospitalar)
 * e art. 20, I, na redação da LC nº 167/2019 (CSLL 32% para as atividades desse inciso).
 * Serviço hospitalar e de auxílio diagnóstico, nas condições da lei (sociedade empresária
 * e normas da Anvisa), fica de fora dos 32%: IRPJ cai no caput de 8% e CSLL nos 12%
 * das demais receitas (art. 20, III). Não é automático para consultório.
 *
 * IRPJ 15%: art. 3º. Adicional de 10% sobre a parcela que exceder R$ 20.000 × meses
 * do período: art. 3º, § 1º, na redação da Lei nº 9.430/1996.
 * CSLL 9%: Lei nº 7.689/1988, art. 3º (regra geral; financeiras têm alíquota própria).
 * PIS cumulativo 0,65% e COFINS cumulativo 3%: regime do lucro presumido
 * (Lei nº 10.637/2002 e Lei nº 10.833/2003).
 */
export const PRESUNCAO_SERVICOS = 0.32;
export const PRESUNCAO_HOSPITAL_IRPJ = 0.08;
export const PRESUNCAO_HOSPITAL_CSLL = 0.12;
export const IRPJ_RATE = 0.15;
export const IRPJ_ADDITIONAL_RATE = 0.1;
export const IRPJ_ADDITIONAL_MONTHLY = 20000;
export const CSLL_RATE = 0.09;
export const PIS_CUMULATIVO = 0.0065;
export const COFINS_CUMULATIVO = 0.03;

/**
 * LC nº 224/2025, art. 4º, § 4º, VII, e § 5º.
 * Em 2026 o acréscimo é de 10% sobre o percentual de presunção, só na receita
 * que exceder R$ 5 milhões no ano. IRPJ desde o 1º trimestre; CSLL desde o 2º
 * (noventena). Perguntas e Respostas da Receita Federal, versão de 30/07/2026.
 * A LC nº 239/2026 eleva o acréscimo para 20% com efeitos em 2027 (IRPJ em
 * 1º/01/2027; CSLL na noventena). Este motor é de 2026 e usa 10%.
 */
export const LP_SURCHARGE_2026 = 0.1;
export const LP_SURCHARGE_ANNUAL_LIMIT = 5_000_000;
export const LP_SURCHARGE_QUARTER_LIMIT = 1_250_000;

/**
 * ISS de Salvador para autônomo.
 * Lei municipal nº 9.304/2017, art. 5º, códigos 16.1, 16.2 e 16.3 da Tabela de Receita nº II:
 * profissional liberal 5% × R$ 18.559,80; nível não superior 5% × R$ 5.007,24;
 * artesão, artífice e artista isentos.
 *
 * TODO(anual): a SEFAZ Salvador informa que a tabela de 2026 foi atualizada pelo
 * Decreto municipal nº 41.304/2025. O valor reajustado não foi lido aqui.
 * Por isso o número entra como ESTIMATIVA editável, não como lançamento oficial.
 */
export const SALVADOR_ISS_FIXO = {
  estimate: true as const,
  liberalBase: 18559.8,
  liberalRate: 0.05,
  liberalAnnual: roundMoney(18559.8 * 0.05),
  naoSuperiorBase: 5007.24,
  naoSuperiorAnnual: roundMoney(5007.24 * 0.05),
  source:
    "Lei municipal de Salvador nº 9.304/2017, art. 5º. Atualização de 2026 (Decreto nº 41.304/2025) não confirmada — estimativa.",
};

/** Alíquota municipal de ISS da PJ. Padrão legal mínimo/máximo da LC 116 é 2% a 5%. Default editável: 5%. */
export const DEFAULT_ISS_PJ = 0.05;

/**
 * TODO: a alíquota de referência combinada de IBS + CBS NÃO está fixada em lei.
 * O ADCT, art. 130 (EC nº 132/2023), manda o Senado fixá-la por resolução.
 * 26,5% é premissa editável de trabalho, não alíquota vigente.
 */
export const REFERENCIA_IBS_CBS_ESTIMATE = 0.265;

/**
 * LC nº 214/2025, art. 26, IV: nanoempreendedor é a PF com receita bruta inferior
 * a 50% do limite do MEI e que não aderiu ao MEI. Com o limite de R$ 81.000,
 * o corte de 2026 é R$ 40.500. Motorista/entregador de aplicativo: conta 25%
 * do bruto (art. 26, § 10, redação da LC nº 227/2026).
 */
export const NANO_ANNUAL_LIMIT = MEI_ANNUAL_LIMIT * 0.5;

/** ADCT, art. 125, incluído pela EC nº 132/2023. Ano-teste de 2026. */
export const REFORMA_TEST_2026 = { cbs: 0.009, ibs: 0.001 } as const;

export const DEFAULT_ACCOUNTANT_MONTHLY = 300;

export const SOURCES = [
  {
    label: "Lei nº 15.270/2025 (redução do IRPF e dividendos)",
    href: "https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2025/lei/l15270.htm",
  },
  {
    label: "Receita Federal — Tributação de 2026 (tabelas do IRPF)",
    href: "https://www.gov.br/receitafederal/pt-br/assuntos/meu-imposto-de-renda/tabelas/2026",
  },
  {
    label: "Receita Federal — exemplos da Lei nº 15.270/2025",
    href: "https://www.gov.br/receitafederal/pt-br/assuntos/meu-imposto-de-renda/tabelas/exemplos-de-aplicacao-da-lei-15-270-2025",
  },
  {
    label: "LC nº 123/2006 (Simples Nacional e MEI)",
    href: "https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp123.htm",
  },
  {
    label: "LC nº 116/2003 (ISS e lista de serviços)",
    href: "https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp116.htm",
  },
  {
    label: "LC nº 214/2025 compilada (IBS/CBS)",
    href: "https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp214compilado.htm",
  },
  {
    label: "EC nº 132/2023 (Reforma Tributária)",
    href: "https://www.planalto.gov.br/ccivil_03/constituicao/emendas/emc/emc132.htm",
  },
  {
    label: "LC nº 224/2025 (acréscimo da presunção em 2026)",
    href: "https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp224.htm",
  },
  {
    label: "Lei nº 9.249/1995 (lucro presumido e IRPJ)",
    href: "https://www.planalto.gov.br/ccivil_03/leis/l9249.htm",
  },
  {
    label: "INSS — tabela de contribuição mensal (jan/2026)",
    href: "https://www.gov.br/inss/pt-br/direitos-e-deveres/inscricao-e-contribuicao/tabela-de-contribuicao-mensal",
  },
  {
    label: "Simples Nacional — valores do DAS-MEI em 2026",
    href: "https://www8.receita.fazenda.gov.br/simplesnacional/Noticias/NoticiaCompleta.aspx?id=c3b2044c-ff97-432a-b33c-ecf2a3df6dc3",
  },
  {
    label: "Anexo XI da Resolução CGSN nº 140/2018 (ocupações do MEI)",
    href: "https://www8.receita.fazenda.gov.br/SimplesNacional/Arquivos/manual/Anexo_XI.pdf",
  },
  {
    label: "Portal do Empreendedor",
    href: "https://www.gov.br/empresas-e-negocios/pt-br/empreendedor",
  },
  {
    label: "SEFAZ Salvador — legislação (Tabela de Receita nº II, ISS)",
    href: "https://www2.sefaz.salvador.ba.gov.br/legislacao/leis/lei-1",
  },
  {
    label: "Prefeitura de Salvador — boletos de ISS autônomo 2026",
    href: "https://salvador.ba.gov.br/boletos-da-tff-e-do-iss-autonomo-2026-ja-estao-disponiveis-para-emissao-no-site-da-sefaz-salvador/",
  },
] as const;
