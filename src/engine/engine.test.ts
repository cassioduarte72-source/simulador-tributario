import { describe, expect, it } from "vitest";
import { ANEXO_III, ANEXO_V, MEI_DAS, SALVADOR_ISS_FIXO } from "../data/constants";
import { PROFESSIONS } from "../data/professions";
import { employeeInss, individualInss } from "./inss";
import { annualReduction, minimumTaxBeforeReducer, monthlyIr, monthlyReduction, progressiveTax } from "./irpf";
import { IRPF_MONTHLY_BRACKETS } from "../data/constants";
import { annexFromFatorR, effectiveRate } from "./simples";
import { dividendWithholding, exampleInput, presumedSlice, simulate } from "./simulate";
import { parseBrl } from "../format";
import { findLc116, LC116_ITEMS } from "../data/lc116";
import { profileForService } from "./enquadramento";

describe("IRPF 2026", () => {
  it("zera a faixa até R$ 2.428,80 e aplica 15% na faixa seguinte", () => {
    expect(progressiveTax(2428.8, IRPF_MONTHLY_BRACKETS)).toBe(0);
    expect(progressiveTax(3000, IRPF_MONTHLY_BRACKETS)).toBe(55.84);
  });

  it("usa a redução da Lei 15.270 sobre o rendimento bruto", () => {
    expect(monthlyReduction(6000, 1000)).toBe(179.75);
    expect(monthlyReduction(5000, 200)).toBe(200);
    expect(monthlyReduction(5000, 400)).toBe(312.89);
    expect(monthlyReduction(8000, 1000)).toBe(0);
    expect(annualReduction(50000, 1000)).toBe(1000);
    expect(annualReduction(100000, 1000)).toBe(0);
  });

  it("no exemplo da Receita, R$ 6.000 com desconto simplificado paga R$ 394,54", () => {
    const tax = monthlyIr(6000, 0);
    expect(tax.method).toBe("simplificado");
    expect(tax.tax).toBe(394.54);
  });
});

describe("INSS 2026", () => {
  it("desconta o empregado de R$ 2.500 pela tabela progressiva", () => {
    expect(employeeInss(2500)).toBe(200.69);
  });

  it("trava o empregado no teto", () => {
    expect(employeeInss(20000)).toBe(988.09);
    expect(employeeInss(8475.55)).toBe(988.09);
  });

  it("limita o autônomo ao teto que sobra depois do CLT e usa 20% para cliente PF", () => {
    const inss = individualInss(6000, 2500, 0);
    expect(inss.base).toBe(5975.55);
    expect(inss.amount).toBe(1195.11);
  });

  it("retém 11% na parcela de cliente PJ", () => {
    const inss = individualInss(4000, 0, 1);
    expect(inss.amount).toBe(440);
  });
});

describe("Simples e MEI", () => {
  it("mantém as parcelas a deduzir oficiais da primeira e da segunda faixa", () => {
    expect(ANEXO_III[0]).toMatchObject({ nominal: 0.06, deduction: 0 });
    expect(ANEXO_III[1]).toMatchObject({ nominal: 0.112, deduction: 9360 });
    expect(ANEXO_V[0]).toMatchObject({ nominal: 0.155, deduction: 0 });
    expect(effectiveRate(72000, "III").effective).toBeCloseTo(0.06, 8);
  });

  it("manda para o Anexo III quando o Fator R chega a 28%", () => {
    expect(annexFromFatorR(0.28)).toBe("III");
    expect(annexFromFatorR(0.279)).toBe("V");
  });

  it("monta o DAS-MEI de serviço com INSS de 5% do mínimo mais R$ 5", () => {
    expect(MEI_DAS.inss).toBe(81.05);
    expect(MEI_DAS.inss + MEI_DAS.iss).toBe(86.05);
  });
});

describe("Lucro presumido e dividendos", () => {
  it("aplica o acréscimo de 10% só acima de R$ 1,25 milhão no trimestre", () => {
    expect(presumedSlice(1_000_000, 0.32, true)).toBeCloseTo(320_000, 6);
    expect(presumedSlice(1_500_000, 0.32, true)).toBeCloseTo(488_000, 6);
    expect(presumedSlice(1_500_000, 0.32, false)).toBeCloseTo(480_000, 6);
  });

  it("isenta dividendos até R$ 50.000 e retém 10% sobre o total acima disso", () => {
    expect(dividendWithholding(50000)).toBe(0);
    expect(dividendWithholding(60000)).toBe(6000);
  });

  it("calcula a tributação mínima antes do redutor", () => {
    expect(minimumTaxBeforeReducer(600000, 0)).toBe(0);
    expect(minimumTaxBeforeReducer(900000, 0)).toBe(45000);
    expect(minimumTaxBeforeReducer(1_200_000, 10000)).toBe(110000);
  });
});

describe("tabela de profissões", () => {
  it("cobre dezenas de ofícios e não libera MEI para personal trainer", () => {
    expect(PROFESSIONS.length).toBeGreaterThanOrEqual(40);
    expect(PROFESSIONS.length).toBeLessThanOrEqual(60);
    const personal = PROFESSIONS.find((item) => item.id === "educacao-fisica");
    expect(personal?.mei.allowed).toBe(false);
    const cabelo = PROFESSIONS.find((item) => item.id === "cabeleireiro");
    expect(cabelo?.mei.allowed).toBe(true);
    expect(cabelo && cabelo.mei.allowed && cabelo.mei.cnae).toBe("9602-5/01");
  });
});

describe("exemplo do personal trainer", () => {
  const result = simulate(exampleInput());
  const pf = result.regimes.find((item) => item.id === "pf");
  const simples = result.regimes.find((item) => item.id === "simples");
  const lp = result.regimes.find((item) => item.id === "lp");
  const mei = result.regimes.find((item) => item.id === "mei");

  it("recusa o MEI e fica no Anexo III com pró-labore de 28%", () => {
    expect(mei?.available).toBe(false);
    expect(result.annex).toBe("III");
    expect(result.proLaboreUsed).toBe(1680);
    expect(result.fatorR).toBeCloseTo(0.28, 6);
    expect(SALVADOR_ISS_FIXO.liberalAnnual).toBe(927.99);
    expect(SALVADOR_ISS_FIXO.estimate).toBe(true);
  });

  it("cobra o complemento de IR no ajuste anual da pessoa física", () => {
    expect(pf?.adjustmentAnnual).toBe(9500.02);
    expect(pf?.netAnnual).toBe(72028.07);
  });

  it("deixa o Simples à frente do Lucro Presumido e da pessoa física", () => {
    expect(simples?.netAnnual).toBe(89454.12);
    expect(lp?.netAnnual).toBe(77984.52);
    expect(result.recommendation?.id).toBe("simples");
  });

  it("trata a alíquota de referência como estimativa e não soma o teste de 2026", () => {
    expect(result.reforma.referenceIsEstimate).toBe(true);
    expect(result.reforma.nano).toBe(false);
    expect(result.reforma.pfIbsCbsAnnual).toBeGreaterThan(0);
    expect(result.assumptions.some((item) => item.includes("não foi somado"))).toBe(true);
  });
});

describe("outras bordas", () => {
  it("tira o programador do Anexo III quando o pró-labore fica abaixo de 28%", () => {
    const result = simulate({
      ...exampleInput(),
      serviceCode: "1.04",
      cltGross: 0,
      monthlyRevenue: 10000,
      proLabore: 1000,
      issFixoAnnual: 0,
    });
    expect(result.annex).toBe("V");
    const das = result.regimes.find((item) => item.id === "simples")?.lines.find((item) => item.label === "DAS");
    expect(das?.monthly).toBe(1550);
  });

  it("bloqueia Simples de marmiteiro e libera o DAS de comércio do MEI", () => {
    const result = simulate({
      ...exampleInput(),
      serviceCode: "",
      professionId: "marmiteiro",
      cltGross: 0,
      monthlyRevenue: 4000,
      issFixoAnnual: 0,
    });
    expect(result.regimes.find((item) => item.id === "simples")?.available).toBe(false);
    expect(result.regimes.find((item) => item.id === "lp")?.available).toBe(false);
    const mei = result.regimes.find((item) => item.id === "mei");
    expect(mei?.available).toBe(true);
    expect(mei?.lines.find((item) => item.label === "DAS-MEI")?.monthly).toBe(82.05);
  });

  it("desenquadra o MEI acima de R$ 81 mil no ano", () => {
    const result = simulate({
      ...exampleInput(),
      serviceCode: "6.01",
      cltGross: 0,
      monthlyRevenue: 7000,
      issFixoAnnual: 0,
    });
    expect(result.regimes.find((item) => item.id === "mei")?.available).toBe(false);
  });
});

describe("máscara de reais", () => {
  it("lê o formato brasileiro com milhar e centavos", () => {
    expect(parseBrl("R$ 1.234,56")).toBe(1234.56);
    expect(parseBrl("1.234,56")).toBe(1234.56);
    expect(parseBrl("1234,56")).toBe(1234.56);
    expect(parseBrl("R$ 6.000,00")).toBe(6000);
    expect(parseBrl("")).toBe(0);
    expect(parseBrl("10.000")).toBe(10000);
    expect(parseBrl("10.50")).toBe(10.5);
  });
});

describe("lista da LC 116 e enquadramento", () => {
  it("traz a redação oficial do subitem 4.01 e descarta item vetado", () => {
    expect(LC116_ITEMS.length).toBeGreaterThan(150);
    expect(findLc116("4.01")?.description).toBe("Medicina e biomedicina.");
    expect(findLc116("1.03")?.description.startsWith("Processamento, armazenamento ou hospedagem")).toBe(true);
    expect(findLc116("7.15")).toBeUndefined();
    expect(findLc116("13.01")).toBeUndefined();
    expect(findLc116("6.06")?.description).toContain("tatuagens");
  });

  it("liga 6.04 ao personal trainer, sem MEI e com Fator R", () => {
    const profile = profileForService("6.04");
    expect(profile?.sourceProfessionId).toBe("educacao-fisica");
    expect(profile?.simples.kind).toBe("fator-r");
    expect(profile?.mei.allowed).toBe(false);
    expect(profile?.cnaes.some((item) => item.code === "9313-1/00")).toBe(true);
    const result = simulate(exampleInput());
    expect(result.activity.lc116Item).toBe("6.04");
    expect(result.annex).toBe("III");
  });

  it("manda advocacia para o Anexo IV e contabilidade para o Anexo III sem Fator R", () => {
    expect(profileForService("17.14")?.simples.kind).toBe("anexo-iv");
    expect(profileForService("17.14")?.mei.allowed).toBe(false);
    expect(profileForService("17.19")?.simples.kind).toBe("anexo-iii");
    const contador = simulate({ ...exampleInput(), serviceCode: "17.19", proLabore: "auto" });
    expect(contador.fatorR).toBeNull();
    expect(contador.annex).toBe("III");
  });

  it("permite MEI no subitem 6.01", () => {
    const profile = profileForService("6.01");
    expect(profile?.mei.allowed).toBe(true);
    expect(profile?.cnaes[0]?.code).toBe("9602-5/01");
  });
});
