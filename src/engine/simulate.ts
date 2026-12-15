import {
  COFINS_CUMULATIVO,
  CSLL_RATE,
  DEFAULT_ISS_PJ,
  DIVIDEND_MONTHLY_THRESHOLD,
  DIVIDEND_WITHHOLDING_RATE,
  FATOR_R,
  IRPJ_ADDITIONAL_MONTHLY,
  IRPJ_ADDITIONAL_RATE,
  IRPJ_RATE,
  LP_SURCHARGE_2026,
  LP_SURCHARGE_QUARTER_LIMIT,
  MEI_ANNUAL_LIMIT,
  MEI_DAS,
  MINIMUM_WAGE,
  NANO_ANNUAL_LIMIT,
  PIS_CUMULATIVO,
  PRESUNCAO_HOSPITAL_CSLL,
  PRESUNCAO_HOSPITAL_IRPJ,
  PRESUNCAO_SERVICOS,
  REFERENCIA_IBS_CBS_ESTIMATE,
  SALVADOR_ISS_FIXO,
  SIMPLES_ANNUAL_LIMIT,
} from "../data/constants";
import { findProfession, type Confidence, type MeiRule, type Profession, type SimplesRule } from "../data/professions";
import { profileForService, type CnaeHint } from "./enquadramento";
import { annualIr, minimumTaxBeforeReducer, monthlyIr, type AnnualIr } from "./irpf";
import { employeeInss, individualInss, partnerInss, patronalCpp } from "./inss";
import { MONTHS, roundMoney } from "./money";
import { annexFromFatorR, dasAmount, effectiveRate, fatorR, type AnnexId } from "./simples";

export interface CustomAnswers {
  regulated: boolean;
  intellectual: boolean;
  annexChoice: "fator-r" | "anexo-iii" | "anexo-iv";
  lc116Item: string;
  meiListed: boolean;
  reforma: "none" | "30" | "60";
  issCategory: "liberal" | "nao-superior";
}

export interface SimulationInput {
  professionId: string;
  /** Subitem da lista anexa à LC nº 116/2003. Quando preenchido, manda no enquadramento. */
  serviceCode?: string;
  custom: CustomAnswers;
  monthlyRevenue: number;
  /** 0 a 100. O restante é cliente pessoa física. */
  pjClientPercent: number;
  cltGross: number;
  municipality: string;
  issFixoAnnual: number;
  /** Fração. 0,05 = 5%. */
  issAliquotaPj: number;
  accountantMonthly: number;
  councilAnnualPf: number;
  councilAnnualPj: number;
  /** "auto" recalcula o mínimo do Fator R ou o salário mínimo. */
  proLabore: number | "auto";
  livroCaixaMonthly: number;
  hospitalEquivalence: boolean;
  /** Fração combinada IBS+CBS. Premissa, não alíquota legal. */
  referenciaIbsCbs: number;
}

export interface MoneyLine {
  label: string;
  monthly: number;
  annual: number;
  hint?: string;
  counts: boolean;
}

export interface RegimeResult {
  id: "pf" | "mei" | "simples" | "lp";
  title: string;
  available: boolean;
  reason: string;
  lines: MoneyLine[];
  taxesAnnual: number;
  fixedAnnual: number;
  netAnnual: number;
  netMonthlyCash: number;
  adjustmentAnnual: number;
  notes: string[];
}

export interface ResolvedActivity {
  name: string;
  lc116Item: string;
  lc116Text: string;
  lc116Confidence: Confidence;
  issIncidence: string;
  regulated: boolean;
  council: string | null;
  intellectual: boolean;
  fatorR: boolean;
  simples: SimplesRule;
  mei: MeiRule;
  reformaReduction: 0 | 0.3 | 0.6;
  reformaBasis: string;
  reformaConfidence: Confidence;
  hospitalToggle: boolean;
  issFixoCategory: Profession["issFixoCategory"];
  reviews: string[];
  /** Motorista/entregador de aplicativo: nanoempreendedor conta 25% do bruto. */
  nanoQuarter: boolean;
  cnaes: CnaeHint[];
  plainName: string;
}

export interface SimulationResult {
  activity: ResolvedActivity;
  proLaboreUsed: number;
  fatorR: number | null;
  annex: AnnexId | null;
  regimes: RegimeResult[];
  recommendation: { id: RegimeResult["id"]; title: string; annualNet: number; text: string } | null;
  minimumTaxBeforeReducer: number;
  minimumTaxIncome: number;
  reforma: ReformaView;
  assumptions: string[];
}

export interface ReformaView {
  referenceRate: number;
  referenceIsEstimate: true;
  reduction: number;
  nano: boolean;
  nanoRevenueConsidered: number;
  nanoLimit: number;
  pfIbsCbsAnnual: number;
  notes: string[];
}

export interface ChartPoint {
  revenue: number;
  nets: Partial<Record<RegimeResult["id"], number>>;
}

const EMPTY_CUSTOM: CustomAnswers = {
  regulated: false,
  intellectual: true,
  annexChoice: "fator-r",
  lc116Item: "",
  meiListed: false,
  reforma: "none",
  issCategory: "liberal",
};

export function defaultCustom(): CustomAnswers {
  return { ...EMPTY_CUSTOM };
}

export function resolveActivity(input: Pick<SimulationInput, "professionId" | "custom">): ResolvedActivity {
  if (input.professionId === "outra") {
    const custom = input.custom ?? EMPTY_CUSTOM;
    const simples: SimplesRule =
      custom.annexChoice === "anexo-iv"
        ? {
            kind: "anexo-iv",
            basis: "Opção informada na profissão não listada: Anexo IV, CPP fora do DAS. Confirmar na LC nº 123/2006, art. 18, § 5º-C.",
            confidence: "review",
          }
        : custom.annexChoice === "anexo-iii"
          ? {
              kind: "anexo-iii",
              basis: "Opção informada na profissão não listada: Anexo III sem Fator R. Confirmar na LC nº 123/2006, art. 18.",
              confidence: "review",
            }
          : {
              kind: "fator-r",
              basis: custom.intellectual
                ? "Atividade intelectual/técnica informada pelo usuário: caminho usual do art. 18, § 5º-I, XII (Anexo V, ou III se Fator R ≥ 28%). Não é enquadramento de ofício."
                : "Fator R marcado pelo usuário, sem atividade intelectual declarada. Confirmar o inciso.",
              confidence: "review",
            };
    const reduction = custom.reforma === "60" ? 0.6 : custom.reforma === "30" ? 0.3 : 0;
    return {
      name: "Outra profissão",
      lc116Item: custom.lc116Item.trim() || "não informado",
      lc116Text: "Item preenchido pelo usuário. Conferir na lista anexa à LC nº 116/2003.",
      lc116Confidence: "review",
      issIncidence: "LC nº 116/2003, art. 3º, caput, salvo exceção do item informado.",
      regulated: custom.regulated,
      council: custom.regulated ? "conselho informado pelo usuário" : null,
      intellectual: custom.intellectual,
      fatorR: simples.kind === "fator-r",
      simples,
      mei: custom.meiListed
        ? {
            allowed: true,
            occupation: "Ocupação declarada como constante do Anexo XI",
            cnae: "conferir",
            cnaeText: "CNAE não verificado — a declaração é do usuário.",
            iss: true,
            icms: false,
          }
        : {
            allowed: false,
            reason: "Usuário informou que a ocupação não está no Anexo XI da Resolução CGSN nº 140/2018.",
            cnaeSuggested: null,
            cnaeText: "Sem CNAE sugerido.",
          },
      reformaReduction: reduction,
      reformaBasis:
        reduction === 0.6
          ? "Usuário marcou redução de 60% (art. 130 ou outro anexo da LC nº 214/2025). Confirmar o NBS."
          : reduction === 0.3
            ? "Usuário marcou redução de 30% do art. 127. Ela só vale para as 18 profissões do caput, com os requisitos dos parágrafos."
            : "Sem redução marcada. Art. 127 é lista fechada; art. 130 depende do NBS.",
      reformaConfidence: "review",
      hospitalToggle: false,
      issFixoCategory: custom.issCategory,
      reviews: ["Profissão fora da tabela curada: todo o enquadramento depende das respostas e precisa de revisão."],
      nanoQuarter: false,
      cnaes: [],
      plainName: "Outra profissão",
    };
  }

  const profession = findProfession(input.professionId) ?? findProfession("educacao-fisica");
  if (!profession) {
    throw new Error("Tabela de profissões vazia.");
  }
  const reviews: string[] = [];
  if (profession.lc116.confidence === "review") reviews.push(`Item da LC nº 116 (${profession.lc116.item}) precisa de confirmação.`);
  if (
    profession.simples.kind !== "blocked" &&
    profession.simples.kind !== "simples-vedado" &&
    profession.simples.confidence === "review"
  ) {
    reviews.push("Anexo do Simples marcado para confirmação.");
  }
  if (profession.reforma.confidence === "review") reviews.push("Redução da reforma marcada para confirmação do NBS ou do anexo.");
  if (!profession.mei.allowed && profession.mei.cnaeSuggested) reviews.push("CNAE de quem não é MEI é sugestão, não consulta à CONCLA.");

  return {
    name: profession.name,
    lc116Item: profession.lc116.item,
    lc116Text: profession.lc116.text,
    lc116Confidence: profession.lc116.confidence,
    issIncidence: profession.issIncidence,
    regulated: profession.regulated,
    council: profession.council,
    intellectual: profession.intellectual,
    fatorR: profession.simples.kind === "fator-r",
    simples: profession.simples,
    mei: profession.mei,
    reformaReduction: profession.reforma.reduction,
    reformaBasis: profession.reforma.basis,
    reformaConfidence: profession.reforma.confidence,
    hospitalToggle: profession.hospitalToggle,
    issFixoCategory: profession.issFixoCategory,
    reviews,
    nanoQuarter: profession.id === "motorista-app" || profession.id === "motoboy",
    cnaes: cnaesFromProfession(profession),
    plainName: profession.name,
  };
}

function cnaesFromProfession(profession: Profession): CnaeHint[] {
  const code = profession.mei.allowed ? profession.mei.cnae : profession.mei.cnaeSuggested;
  if (!code) return [];
  return [{ code, label: profession.mei.cnaeText }];
}

function activityFromProfile(code: string): ResolvedActivity {
  const profile = profileForService(code);
  if (!profile) {
    throw new Error(`Subitem ${code} não está na lista anexa à LC nº 116/2003.`);
  }
  return {
    name: profile.displayName,
    lc116Item: profile.item.code,
    lc116Text: profile.item.description,
    lc116Confidence: "verified",
    issIncidence: profile.issIncidence,
    regulated: profile.regulated,
    council: profile.council,
    intellectual: profile.intellectual,
    fatorR: profile.simples.kind === "fator-r",
    simples: profile.simples,
    mei: profile.mei,
    reformaReduction: profile.reforma.reduction,
    reformaBasis: profile.reforma.basis,
    reformaConfidence: profile.reforma.confidence,
    hospitalToggle: profile.hospitalToggle,
    issFixoCategory: profile.issFixoCategory,
    reviews: profile.reviews,
    nanoQuarter: profile.nanoQuarter,
    cnaes: profile.cnaes,
    plainName: profile.plainName,
  };
}

export function suggestedProLabore(monthlyRevenue: number, usesFatorR: boolean): number {
  if (monthlyRevenue <= 0) return 0;
  if (!usesFatorR) return MINIMUM_WAGE;
  return roundMoney(Math.max(MINIMUM_WAGE, monthlyRevenue * FATOR_R));
}

export function suggestedIssFixo(
  category: Profession["issFixoCategory"],
  municipality: string,
): { value: number; estimate: boolean; note: string } {
  if (category === "mercadoria") {
    return {
      value: 0,
      estimate: false,
      note: "O Anexo XI trata esta ocupação como ICMS, não como ISS. O campo fica zerado para você ajustar se o município cobrar ISS.",
    };
  }
  if (!municipality.toLowerCase().includes("salvador")) {
    return {
      value: 0,
      estimate: true,
      note: `Não há ISS fixo deste município na tabela. O campo fica em zero para você preencher. Confirme o valor com a prefeitura${municipality ? ` de ${municipality}` : ""}.`,
    };
  }
  if (category === "liberal") {
    return {
      value: SALVADOR_ISS_FIXO.liberalAnnual,
      estimate: true,
      note: "Salvador, profissional liberal: R$ 927,99 pela Lei municipal nº 9.304/2017. A tabela de 2026 pode ter sido reajustada. Confirme na prefeitura.",
    };
  }
  return {
    value: SALVADOR_ISS_FIXO.naoSuperiorAnnual,
    estimate: true,
    note: "Salvador, nível não superior: R$ 250,36 pela Lei municipal nº 9.304/2017. Confirme na prefeitura se o boleto de 2026 veio diferente.",
  };
}

export function dividendWithholding(monthlyDividends: number): number {
  if (monthlyDividends <= DIVIDEND_MONTHLY_THRESHOLD) return 0;
  return roundMoney(monthlyDividends * DIVIDEND_WITHHOLDING_RATE);
}

export function simulate(input: SimulationInput): SimulationResult {
  const activity = input.serviceCode ? activityFromProfile(input.serviceCode) : resolveActivity(input);
  const revenue = Math.max(0, input.monthlyRevenue);
  const clt = Math.max(0, input.cltGross);
  const pjRatio = clamp01(input.pjClientPercent / 100);
  const issRate = clamp01(input.issAliquotaPj || DEFAULT_ISS_PJ);
  const livro = Math.max(0, input.livroCaixaMonthly);
  const accountant = Math.max(0, input.accountantMonthly);
  const councilPf = Math.max(0, input.councilAnnualPf);
  const councilPj = Math.max(0, input.councilAnnualPj);
  const proLabore =
    input.proLabore === "auto" ? suggestedProLabore(revenue, activity.fatorR) : Math.max(0, input.proLabore);
  const annualRevenue = roundMoney(revenue * MONTHS);
  const inssClt = employeeInss(clt);
  const usesHospital = activity.hospitalToggle && input.hospitalEquivalence;

  const regimes = [
    regimePf({ revenue, clt, pjRatio, livro, issFixo: Math.max(0, input.issFixoAnnual), councilPf, inssClt }),
    regimeMei({ activity, revenue, annualRevenue, clt, inssClt, councilPf }),
    regimeSimples({
      activity,
      revenue,
      annualRevenue,
      clt,
      inssClt,
      proLabore,
      accountant,
      councilPj,
      issRate,
    }),
    regimeLp({
      activity,
      revenue,
      clt,
      inssClt,
      proLabore,
      accountant,
      councilPj,
      issRate,
      hospital: usesHospital,
    }),
  ];

  const fator = activity.fatorR && revenue > 0 ? fatorR(proLabore * MONTHS, annualRevenue) : null;
  const annex =
    activity.simples.kind === "blocked" || activity.simples.kind === "simples-vedado"
      ? null
      : activity.simples.kind === "fator-r"
        ? annexFromFatorR(fator ?? 0)
        : activity.simples.kind === "anexo-iii"
          ? "III"
          : "IV";

  const pf = regimes.find((item) => item.id === "pf");
  const recommendation = recommend(regimes, activity, pf?.adjustmentAnnual ?? 0);
  const focus = regimes.find((item) => item.id === recommendation?.id && item.available);
  const minimumIncome =
    focus && (focus.id === "simples" || focus.id === "lp")
      ? minimumIncomeOfPj(clt, proLabore, focus)
      : focus?.id === "mei"
        ? roundMoney(
            clt * MONTHS +
              Math.max(
                0,
                revenue * MONTHS -
                  (focus.lines.find((item) => item.label.startsWith("DAS"))?.annual ?? 0) -
                  focus.fixedAnnual,
              ),
          )
        : roundMoney((clt + revenue) * MONTHS);
  const irPaid =
    (focus?.lines.find((item) => item.label.startsWith("IRPF"))?.annual ?? 0) +
    (focus?.lines.find((item) => item.label.startsWith("Retenção de 10%"))?.annual ?? 0);
  const minimumTax = minimumTaxBeforeReducer(minimumIncome, irPaid);

  return {
    activity,
    proLaboreUsed: proLabore,
    fatorR: fator,
    annex,
    regimes,
    recommendation,
    minimumTaxBeforeReducer: minimumTax,
    minimumTaxIncome: minimumIncome,
    reforma: buildReforma(input, activity, revenue),
    assumptions: assumptions(activity, usesHospital),
  };
}

function minimumIncomeOfPj(clt: number, proLabore: number, regime: RegimeResult): number {
  const dividends = regime.lines.find((line) => line.label.startsWith("Lucro distribuído"));
  return roundMoney(clt * MONTHS + proLabore * MONTHS + Math.max(0, dividends?.annual ?? 0));
}

export function chartSeries(input: SimulationInput): ChartPoint[] {
  const points: ChartPoint[] = [];
  for (let revenue = 2000; revenue <= 50000; revenue += 2000) {
    const result = simulate({ ...input, monthlyRevenue: revenue });
    const nets: ChartPoint["nets"] = {};
    for (const regime of result.regimes) {
      if (regime.available) nets[regime.id] = roundMoney(regime.netAnnual / MONTHS);
    }
    points.push({ revenue, nets });
  }
  return points;
}

export function crossings(
  points: ChartPoint[],
  left: RegimeResult["id"],
  right: RegimeResult["id"],
): { revenue: number; netMonthly: number }[] {
  const found: { revenue: number; netMonthly: number }[] = [];
  for (let index = 1; index < points.length; index += 1) {
    const previous = points[index - 1];
    const current = points[index];
    const a0 = previous.nets[left];
    const b0 = previous.nets[right];
    const a1 = current.nets[left];
    const b1 = current.nets[right];
    if (a0 === undefined || b0 === undefined || a1 === undefined || b1 === undefined) continue;
    const d0 = a0 - b0;
    const d1 = a1 - b1;
    if (d0 === 0) {
      found.push({ revenue: previous.revenue, netMonthly: a0 });
    } else if (d0 * d1 < 0) {
      const t = d0 / (d0 - d1);
      found.push({
        revenue: roundMoney(previous.revenue + t * (current.revenue - previous.revenue)),
        netMonthly: roundMoney(a0 + t * (a1 - a0)),
      });
    }
  }
  return found;
}

function regimePf(args: {
  revenue: number;
  clt: number;
  pjRatio: number;
  livro: number;
  issFixo: number;
  councilPf: number;
  inssClt: number;
}): RegimeResult {
  const { revenue, clt, pjRatio, livro, issFixo, councilPf, inssClt } = args;
  const ci = individualInss(revenue, clt, pjRatio);
  const carne = monthlyIr(revenue, ci.amount + Math.min(livro, revenue));
  const cltIr = monthlyIr(clt, inssClt);
  const receipts = (clt + revenue) * MONTHS;
  const legal = inssClt * MONTHS + ci.amount * MONTHS + Math.min(livro, revenue) * MONTHS;
  const annual = annualIr(receipts, legal);
  const taxes = roundMoney(inssClt * MONTHS + ci.amount * MONTHS + annual.tax + issFixo);
  const fixed = councilPf;
  const gross = roundMoney((clt + revenue) * MONTHS);
  const net = roundMoney(gross - taxes - fixed);
  const cashIr = roundMoney((carne.tax + cltIr.tax) * MONTHS);
  const adjustment = roundMoney(annual.tax - cashIr);
  const lines: MoneyLine[] = [
    line("INSS do emprego CLT", inssClt, inssClt * MONTHS, "Tabela progressiva do segurado empregado."),
    line(
      "INSS do autônomo",
      ci.amount,
      ci.amount * MONTHS,
      `Base R$ ${ci.base.toLocaleString("pt-BR")} depois do teto. ${pct(1 - pjRatio)} a 20% (clientes PF) e ${pct(pjRatio)} a 11% retidos (clientes PJ).`,
    ),
    line("IRPF depois do ajuste anual", roundMoney(annual.tax / MONTHS), annual.tax, annualHint(annual)),
    line("ISS fixo do autônomo", roundMoney(issFixo / MONTHS), issFixo, "Valor anual informado. Em Salvador o sugerido é estimativa da Lei nº 9.304/2017."),
    line("Anuidade do conselho (PF)", roundMoney(fixed / MONTHS), fixed, "Editável. Zero se o campo estiver vazio."),
  ];

  return {
    id: "pf",
    title: "Autônomo (pessoa física)",
    available: true,
    reason: "Carnê-leão, INSS de contribuinte individual e ISS fixo municipal.",
    lines,
    taxesAnnual: taxes,
    fixedAnnual: fixed,
    netAnnual: net,
    netMonthlyCash: roundMoney((net + adjustment) / MONTHS),
    adjustmentAnnual: adjustment,
    notes: [
      adjustment > 1
        ? "O imposto do mês (fonte do CLT + carnê-leão) não fecha o ano. O ajuste soma as duas rendas e pode cobrar a diferença."
        : "Nestes números o ajuste anual não cobra complemento relevante sobre o que já foi pago no mês.",
      "O 13º do CLT é tributado só na fonte e não entra nesta base anual.",
      "O complemento de 9% para chegar a 20% quando há retenção da PJ não está somado. Ele é opção de quem quer o plano cheio.",
    ],
  };
}

function regimeMei(args: {
  activity: ResolvedActivity;
  revenue: number;
  annualRevenue: number;
  clt: number;
  inssClt: number;
  councilPf: number;
}): RegimeResult {
  const { activity, revenue, annualRevenue, clt, inssClt, councilPf } = args;
  const mei = activity.mei;
  if (!mei.allowed) {
    return unavailable("mei", "MEI", mei.reason);
  }
  if (annualRevenue > MEI_ANNUAL_LIMIT) {
    return unavailable(
      "mei",
      "MEI",
      `Receita anual de R$ ${annualRevenue.toLocaleString("pt-BR")} passa do limite de R$ 81.000 (LC nº 123/2006, art. 18-A).`,
    );
  }
  const das = roundMoney(MEI_DAS.inss + (mei.iss ? MEI_DAS.iss : 0) + (mei.icms ? MEI_DAS.icms : 0));
  const annual = annualIr(clt * MONTHS, inssClt * MONTHS);
  const profitMonthly = roundMoney(revenue - das - councilPf / MONTHS);
  const dividendTax = dividendWithholding(profitMonthly);
  const taxes = roundMoney(das * MONTHS + inssClt * MONTHS + annual.tax + dividendTax * MONTHS);
  const gross = roundMoney((clt + revenue) * MONTHS);
  const net = roundMoney(gross - taxes - councilPf);
  const cltIr = monthlyIr(clt, inssClt);
  const adjustment = roundMoney(annual.tax - cltIr.tax * MONTHS);
  return {
    id: "mei",
    title: "MEI",
    available: true,
    reason: `${mei.occupation}. CNAE ${mei.cnae} — ${mei.cnaeText}.`,
    lines: [
      line("DAS-MEI", das, das * MONTHS, `INSS R$ ${MEI_DAS.inss.toFixed(2)} + ${mei.iss ? "ISS R$ 5" : "sem ISS"} + ${mei.icms ? "ICMS R$ 1" : "sem ICMS"}.`),
      line("INSS do emprego CLT", inssClt, inssClt * MONTHS),
      line("IRPF do salário CLT, depois do ajuste", roundMoney(annual.tax / MONTHS), annual.tax, "O lucro do MEI distribuído não entra no ajuste. O salário entra."),
      line("Retenção de 10% sobre lucro acima de R$ 50 mil no mês", dividendTax, dividendTax * MONTHS, "Lei nº 15.270/2025. Abaixo do corte, zero."),
      line("Anuidade do conselho (PF)", roundMoney(councilPf / MONTHS), councilPf, "MEI não paga a anuidade de PJ. O campo de PF continua editável.", true),
    ],
    taxesAnnual: taxes,
    fixedAnnual: councilPf,
    netAnnual: net,
    netMonthlyCash: roundMoney((net + adjustment) / MONTHS),
    adjustmentAnnual: adjustment,
    notes: [
      "Contador não é obrigatório no MEI e não entrou neste cenário.",
      "O DAS não diminui por causa do teto do emprego CLT.",
      "Há um empregado no máximo, e a atividade tem de ser só a ocupação do Anexo XI.",
    ],
  };
}

function regimeSimples(args: {
  activity: ResolvedActivity;
  revenue: number;
  annualRevenue: number;
  clt: number;
  inssClt: number;
  proLabore: number;
  accountant: number;
  councilPj: number;
  issRate: number;
}): RegimeResult {
  const { activity, revenue, annualRevenue, clt, inssClt, proLabore, accountant, councilPj, issRate } = args;
  if (activity.simples.kind === "blocked" || activity.simples.kind === "simples-vedado") {
    return unavailable("simples", "ME no Simples Nacional", activity.simples.reason);
  }
  if (annualRevenue > SIMPLES_ANNUAL_LIMIT) {
    return unavailable("simples", "ME no Simples Nacional", "Receita acima de R$ 4,8 milhões: fora do Simples (LC nº 123/2006, art. 3º).");
  }
  const annex: AnnexId =
    activity.simples.kind === "fator-r"
      ? annexFromFatorR(fatorR(proLabore * MONTHS, annualRevenue))
      : activity.simples.kind === "anexo-iv"
        ? "IV"
        : "III";
  const rate = effectiveRate(annualRevenue, annex);
  const das = revenue <= 0 ? 0 : dasAmount(revenue, annualRevenue, annex);
  const issOutside = rate.issOutside ? roundMoney(revenue * issRate) : 0;
  const cpp = annex === "IV" ? patronalCpp(proLabore) : 0;
  const partner = partnerInss(proLabore, clt);
  const annual = annualIr((clt + proLabore) * MONTHS, (inssClt + partner.amount) * MONTHS);
  const councilMonthly = councilPj / MONTHS;
  const dividends = roundMoney(revenue - das - issOutside - cpp - accountant - councilMonthly - proLabore);
  const dividendTax = dividendWithholding(dividends);
  const companyTax = roundMoney((das + issOutside + cpp) * MONTHS);
  const personalTax = roundMoney(inssClt * MONTHS + partner.amount * MONTHS + annual.tax + dividendTax * MONTHS);
  const fixed = roundMoney(accountant * MONTHS + councilPj);
  const gross = roundMoney((clt + revenue) * MONTHS);
  const net = roundMoney(gross - companyTax - personalTax - fixed);
  const cltIr = monthlyIr(clt, inssClt);
  const proIr = monthlyIr(proLabore, partner.amount);
  const adjustment = roundMoney(annual.tax - (cltIr.tax + proIr.tax) * MONTHS);
  const ratio = revenue > 0 ? fatorR(proLabore * MONTHS, annualRevenue) : 0;

  return {
    id: "simples",
    title: `ME no Simples (Anexo ${annex})`,
    available: true,
    reason: activity.simples.basis,
    lines: [
      line("DAS", das, das * MONTHS, `Alíquota efetiva ${(rate.effective * 100).toFixed(2).replace(".", ",")}% na faixa até R$ ${rate.bracketUpTo.toLocaleString("pt-BR")}. Nominal ${(rate.nominal * 100).toFixed(2).replace(".", ",")}%, parcela a deduzir R$ ${rate.deduction.toLocaleString("pt-BR")}.`),
      line("ISS fora do DAS", issOutside, issOutside * MONTHS, rate.issOutside ? "6ª faixa: o ISS não está no DAS." : "Nas faixas 1 a 5 o ISS está dentro do DAS."),
      line("CPP patronal (20% fora do DAS)", cpp, cpp * MONTHS, annex === "IV" ? "Anexo IV: a contribuição patronal não entra no DAS." : "Anexos III e V: a CPP está dentro do DAS."),
      line("INSS do sócio sobre o pró-labore (11%)", partner.amount, partner.amount * MONTHS, `Base limitada ao teto restante depois do CLT: R$ ${partner.base.toLocaleString("pt-BR")}.`),
      line("INSS do emprego CLT", inssClt, inssClt * MONTHS),
      line("IRPF de CLT + pró-labore, depois do ajuste", roundMoney(annual.tax / MONTHS), annual.tax, annualHint(annual)),
      line("Retenção de 10% sobre dividendos", dividendTax, dividendTax * MONTHS, `Lucro do mês R$ ${dividends.toLocaleString("pt-BR")}. A retenção só existe acima de R$ 50.000 e incide sobre o total.`),
      line("Lucro distribuído", dividends, dividends * MONTHS, "Não é custo: é o que sobra na empresa depois de tributo, pró-labore, contador e conselho.", false),
      line("Contador", accountant, accountant * MONTHS, undefined, true),
      line("Anuidade do conselho (PJ)", roundMoney(councilPj / MONTHS), councilPj, undefined, true),
    ],
    taxesAnnual: roundMoney(companyTax + personalTax),
    fixedAnnual: fixed,
    netAnnual: net,
    netMonthlyCash: roundMoney((net + adjustment) / MONTHS),
    adjustmentAnnual: adjustment,
    notes: [
      activity.fatorR
        ? `Fator R ${(ratio * 100).toFixed(2).replace(".", ",")}% (pró-labore ÷ faturamento, com receita estável). Corte legal: 28%.`
        : "Esta atividade não usa Fator R no enquadramento adotado.",
      "RBT12 = 12 × o mês informado. Empresa no início de atividade tem outra regra.",
      "Folha do Fator R, neste desenho, é só o pró-labore. Não há FGTS sobre pró-labore nem CPP fora do DAS nos Anexos III e V.",
      "O pró-labore abaixo de um salário mínimo descumpre a prática exigida quando há retirada. O modo automático não deixa passar disso.",
    ],
  };
}

function regimeLp(args: {
  activity: ResolvedActivity;
  revenue: number;
  clt: number;
  inssClt: number;
  proLabore: number;
  accountant: number;
  councilPj: number;
  issRate: number;
  hospital: boolean;
}): RegimeResult {
  const { activity, revenue, clt, inssClt, proLabore, accountant, councilPj, issRate, hospital } = args;
  if (activity.simples.kind === "blocked") {
    return unavailable("lp", "Lucro Presumido", `${activity.simples.reason} O percentual de comércio (8% de IRPJ e 12% de CSLL) também não foi aplicado, para não misturar mercadoria com este motor de serviço.`);
  }
  const irpjRate = hospital ? PRESUNCAO_HOSPITAL_IRPJ : PRESUNCAO_SERVICOS;
  const csllRate = hospital ? PRESUNCAO_HOSPITAL_CSLL : PRESUNCAO_SERVICOS;
  const taxes = presumidoAnnual(revenue, irpjRate, csllRate, issRate);
  const cpp = patronalCpp(proLabore);
  const partner = partnerInss(proLabore, clt);
  const annual = annualIr((clt + proLabore) * MONTHS, (inssClt + partner.amount) * MONTHS);
  const councilMonthly = councilPj / MONTHS;
  const companyMonthly = roundMoney((taxes.irpj + taxes.csll + taxes.pis + taxes.cofins + taxes.iss) / MONTHS + cpp);
  const dividends = roundMoney(revenue - companyMonthly - accountant - councilMonthly - proLabore);
  const dividendTax = dividendWithholding(dividends);
  const companyTax = roundMoney(taxes.irpj + taxes.csll + taxes.pis + taxes.cofins + taxes.iss + cpp * MONTHS);
  const personalTax = roundMoney(inssClt * MONTHS + partner.amount * MONTHS + annual.tax + dividendTax * MONTHS);
  const fixed = roundMoney(accountant * MONTHS + councilPj);
  const gross = roundMoney((clt + revenue) * MONTHS);
  const net = roundMoney(gross - companyTax - personalTax - fixed);
  const cltIr = monthlyIr(clt, inssClt);
  const proIr = monthlyIr(proLabore, partner.amount);
  const adjustment = roundMoney(annual.tax - (cltIr.tax + proIr.tax) * MONTHS);

  return {
    id: "lp",
    title: "Lucro Presumido",
    available: true,
    reason: hospital
      ? "Presunção de serviço hospitalar marcada por você: 8% de IRPJ (caput do art. 15) e 12% de CSLL (art. 20, III, da Lei nº 9.249/1995). Só vale com os requisitos da lei."
      : "Serviços em geral: presunção de 32% no IRPJ e na CSLL (Lei nº 9.249/1995, art. 15, § 1º, III, e art. 20, I).",
    lines: [
      line("IRPJ 15% + adicional de 10%", roundMoney(taxes.irpj / MONTHS), taxes.irpj, hospital ? "Base de 8%." : "Base de 32%. Adicional sobre o que exceder R$ 20.000 × meses do trimestre."),
      line("CSLL 9%", roundMoney(taxes.csll / MONTHS), taxes.csll, hospital ? "Base de 12%." : "Base de 32%."),
      line("PIS cumulativo 0,65%", roundMoney(taxes.pis / MONTHS), taxes.pis),
      line("COFINS cumulativo 3%", roundMoney(taxes.cofins / MONTHS), taxes.cofins),
      line("ISS", roundMoney(taxes.iss / MONTHS), taxes.iss, `Alíquota informada de ${(issRate * 100).toFixed(2).replace(".", ",")}% sobre a receita.`),
      line("CPP patronal 20% sobre o pró-labore", cpp, cpp * MONTHS, "Limitada ao teto do pró-labore desta empresa."),
      line("INSS do sócio (11%)", partner.amount, partner.amount * MONTHS),
      line("INSS do emprego CLT", inssClt, inssClt * MONTHS),
      line("IRPF de CLT + pró-labore, depois do ajuste", roundMoney(annual.tax / MONTHS), annual.tax, annualHint(annual)),
      line("Retenção de 10% sobre dividendos", dividendTax, dividendTax * MONTHS),
      line("Lucro distribuído", dividends, dividends * MONTHS, "Pode ficar negativo se o pró-labore e os custos passarem da receita. Nesse caso o sócio cobre a diferença.", false),
      line("Contador", accountant, accountant * MONTHS, undefined, true),
      line("Anuidade do conselho (PJ)", roundMoney(councilPj / MONTHS), councilPj, undefined, true),
    ],
    taxesAnnual: roundMoney(companyTax + personalTax),
    fixedAnnual: fixed,
    netAnnual: net,
    netMonthlyCash: roundMoney((net + adjustment) / MONTHS),
    adjustmentAnnual: adjustment,
    notes: [
      "Acréscimo da LC nº 224/2025: 10% sobre o percentual de presunção, só na receita do trimestre que passar de R$ 1,25 milhão. IRPJ o ano inteiro de 2026; CSLL a partir do segundo trimestre.",
      "A LC nº 239/2026 muda esse acréscimo para 20% em 2027. Não entrou neste cálculo.",
      "ISS de sociedade de profissionais (Decreto-Lei nº 406/1968, art. 9º) não foi usado. Muitos municípios cobram ISS variável da PJ. Ajuste a alíquota se o seu caso for ISS fixo.",
    ],
  };
}

function presumidoAnnual(monthly: number, irpjPresuncao: number, csllPresuncao: number, issRate: number) {
  const quarter = monthly * 3;
  let irpjBase = 0;
  let csllBase = 0;
  let additional = 0;
  for (let period = 1; period <= 4; period += 1) {
    const irpjQuarter = presumedSlice(quarter, irpjPresuncao, true);
    const csllQuarter = presumedSlice(quarter, csllPresuncao, period > 1);
    irpjBase += irpjQuarter;
    csllBase += csllQuarter;
    additional += Math.max(0, irpjQuarter - IRPJ_ADDITIONAL_MONTHLY * 3) * IRPJ_ADDITIONAL_RATE;
  }
  const annualRevenue = monthly * MONTHS;
  return {
    irpj: roundMoney(irpjBase * IRPJ_RATE + additional),
    csll: roundMoney(csllBase * CSLL_RATE),
    pis: roundMoney(annualRevenue * PIS_CUMULATIVO),
    cofins: roundMoney(annualRevenue * COFINS_CUMULATIVO),
    iss: roundMoney(annualRevenue * issRate),
  };
}

/** Aplica o acréscimo de 10% só na parcela do trimestre acima de R$ 1,25 milhão. */
export function presumedSlice(quarterRevenue: number, rate: number, surcharge: boolean): number {
  if (!surcharge || quarterRevenue <= LP_SURCHARGE_QUARTER_LIMIT) return quarterRevenue * rate;
  const inside = LP_SURCHARGE_QUARTER_LIMIT * rate;
  const excess = (quarterRevenue - LP_SURCHARGE_QUARTER_LIMIT) * rate * (1 + LP_SURCHARGE_2026);
  return inside + excess;
}

function buildReforma(input: SimulationInput, activity: ResolvedActivity, revenue: number): ReformaView {
  const reference = input.referenciaIbsCbs > 0 ? input.referenciaIbsCbs : REFERENCIA_IBS_CBS_ESTIMATE;
  const grossForNano = activity.nanoQuarter ? revenue * 0.25 : revenue;
  const nanoRevenue = roundMoney(grossForNano * MONTHS);
  const nano = nanoRevenue < NANO_ANNUAL_LIMIT && !activity.mei.allowed;
  const reduction = activity.reformaReduction;
  const netRate = reference * (1 - reduction);
  const pfTax = nano ? 0 : roundMoney(revenue * MONTHS * netRate);
  return {
    referenceRate: reference,
    referenceIsEstimate: true,
    reduction,
    nano,
    nanoRevenueConsidered: nanoRevenue,
    nanoLimit: NANO_ANNUAL_LIMIT,
    pfIbsCbsAnnual: pfTax,
    notes: [
      "2026 é ano-teste: CBS 0,9% e IBS 0,1% (ADCT, art. 125). O valor se compensa com PIS/COFINS, e quem cumpre a obrigação acessória pode ser dispensado do recolhimento (LC nº 214/2025, art. 348). Optante do Simples não recolhe o teste. Por isso o teste NÃO entrou na comparação de 2026.",
      "2027: CBS plena e extinção de PIS e COFINS (ADCT, art. 126). Em 2027 e 2028 o IBS fica em 0,05% estadual + 0,05% municipal, e a CBS de referência perde 0,1 ponto (art. 127).",
      "2029 a 2032: ICMS e ISS caem para 9/10, 8/10, 7/10 e 6/10 (art. 128). Em 2033 os dois se extinguem (art. 129).",
      nano
        ? "Nesta receita a pessoa física fica abaixo de 50% do limite do MEI e, se não aderir ao MEI, é nanoempreendedora: não contribuinte de IBS/CBS (LC nº 214/2025, art. 26, IV)."
        : "Acima de R$ 40.500 no ano (ou do corte com o redutor de 25% do aplicativo), a PF deixa de ser nanoempreendedora e pode ser contribuinte.",
      "No Simples, IBS e CBS tendem a ficar dentro do DAS nas vendas a pessoa física. O regime por fora é opção e interessa ao cliente PJ que queira crédito. Este simulador não soma IBS/CBS em cima do DAS de 2026.",
      `Cenário estimado da PF, sem crédito de entrada: alíquota de referência ${(reference * 100).toFixed(1).replace(".", ",")}% × ${(1 - reduction).toLocaleString("pt-BR", { style: "percent" })} = carga de ${(netRate * 100).toFixed(2).replace(".", ",") }% sobre a receita. É ilustração, não lançamento.`,
    ],
  };
}

function recommend(regimes: RegimeResult[], activity: ResolvedActivity, pfAdjustment: number) {
  const available = regimes.filter((item) => item.available).sort((a, b) => b.netAnnual - a.netAnnual);
  if (!available.length || available.every((item) => item.netAnnual === 0 && item.taxesAnnual === 0)) return null;
  const best = available[0];
  const second = available[1];
  const diff = second ? roundMoney(best.netAnnual - second.netAnnual) : 0;
  const openCnpj = best.id !== "pf";
  const parts = [
    `Para estes números, o caminho com mais dinheiro no ano é ${clientRegime(best)}: ${brl(best.netAnnual)} no ano (${brl(best.netAnnual / MONTHS)} por mês, já com o imposto do ano inteiro).`,
  ];
  if (second && diff >= 1) {
    parts.push(`A diferença para ${clientRegime(second)} é ${brl(diff)} no ano.`);
  } else if (second) {
    parts.push(`A diferença para ${clientRegime(second)} é pequena. O contrato e o dia a dia pesam mais do que essa diferença.`);
  }
  parts.push(
    openCnpj
      ? "Nestes números, abrir CNPJ deixa mais renda do que seguir só como autônomo."
      : "Nestes números, seguir como autônomo deixa mais renda do que os CNPJs comparados.",
  );
  if (pfAdjustment > 50) {
    parts.push(
      "O carnê-leão do mês não é o imposto do ano: o salário CLT entra junto no ajuste e pode tirar a redução da Lei nº 15.270. O complemento está na coluna anual da pessoa física.",
    );
  }
  if (!activity.mei.allowed) parts.push("MEI não está disponível para este serviço.");
  if (activity.reviews.length) parts.push("Há ponto de enquadramento marcado para confirmação. Se o anexo mudar, o ranking pode mudar.");
  return { id: best.id, title: best.title, annualNet: best.netAnnual, text: parts.join("\n") };
}

function assumptions(activity: ResolvedActivity, hospital: boolean): string[] {
  return [
    "Faturamento estável: o mês informado se repete doze vezes. RBT12 e o Fator R usam essa hipótese.",
    "Sem despesa além do livro-caixa informado, do contador e da anuidade. Despesa real muda o carnê-leão e o lucro.",
    "Sem dependente, pensão alimentícia nem dedução de instrução.",
    "O 13º salário do CLT fica de fora do ajuste anual, porque é tributado exclusivamente na fonte.",
    hospital
      ? "Equiparação hospitalar ligada pelo usuário. Sem os requisitos da Lei nº 9.249/1995 o correto é 32%."
      : activity.hospitalToggle
        ? "Equiparação hospitalar desligada. Consultório não cai em 8%/12% sozinho."
        : "Presunção de serviço: 32%, salvo o interruptor hospitalar quando a profissão o exibe.",
    "Comparação de 2026, antes da CBS plena. O ano-teste de 0,9% + 0,1% não foi somado.",
  ];
}

function clientRegime(regime: RegimeResult): string {
  if (regime.id === "pf") return "continuar sem CNPJ";
  if (regime.id === "mei") return "o MEI";
  if (regime.id === "simples") return "o Simples Nacional";
  return "o lucro presumido";
}

function unavailable(id: RegimeResult["id"], title: string, reason: string): RegimeResult {
  return {
    id,
    title,
    available: false,
    reason,
    lines: [],
    taxesAnnual: 0,
    fixedAnnual: 0,
    netAnnual: 0,
    netMonthlyCash: 0,
    adjustmentAnnual: 0,
    notes: [],
  };
}

function line(label: string, monthly: number, annual: number, hint?: string, counts = true): MoneyLine {
  return { label, monthly: roundMoney(monthly), annual: roundMoney(annual), hint, counts };
}

function annualHint(annual: AnnualIr): string {
  return `Base ${annual.method === "legal" ? "com deduções legais" : "com desconto simplificado de R$ 17.640"}. Redução da Lei nº 15.270: R$ ${annual.reduction.toLocaleString("pt-BR")}.`;
}

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

function pct(ratio: number): string {
  return `${Math.round(ratio * 100)}%`;
}

function brl(value: number): string {
  return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export const REFERENCE_RATE_DEFAULT = REFERENCIA_IBS_CBS_ESTIMATE;

/** Exemplo da tela: personal trainer, CLT de vigilante, Salvador, só clientes PF. */
export function exampleInput(): SimulationInput {
  return {
    professionId: "educacao-fisica",
    serviceCode: "6.04",
    custom: defaultCustom(),
    monthlyRevenue: 6000,
    pjClientPercent: 0,
    cltGross: 2500,
    municipality: "Salvador/BA",
    issFixoAnnual: SALVADOR_ISS_FIXO.liberalAnnual,
    issAliquotaPj: DEFAULT_ISS_PJ,
    accountantMonthly: 300,
    councilAnnualPf: 0,
    councilAnnualPj: 0,
    proLabore: "auto",
    livroCaixaMonthly: 0,
    hospitalEquivalence: false,
    referenciaIbsCbs: REFERENCIA_IBS_CBS_ESTIMATE,
  };
}
