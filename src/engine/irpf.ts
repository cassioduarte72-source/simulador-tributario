import {
  IRPF_ANNUAL_BRACKETS,
  IRPF_ANNUAL_REDUCTION,
  IRPF_ANNUAL_SIMPLIFIED_DEDUCTION,
  IRPF_MONTHLY_BRACKETS,
  IRPF_MONTHLY_REDUCTION,
  IRPF_MONTHLY_SIMPLIFIED_DEDUCTION,
  MINIMUM_TAX_ANNUAL,
} from "../data/constants";
import { roundMoney } from "./money";

export interface Bracket {
  upTo: number;
  rate: number;
  deduction: number;
}

export function progressiveTax(base: number, brackets: readonly Bracket[]): number {
  if (base <= 0) return 0;
  const bracket = brackets.find((item) => base <= item.upTo) ?? brackets[brackets.length - 1];
  return roundMoney(Math.max(0, base * bracket.rate - bracket.deduction));
}

/**
 * Redução mensal. `receipts` é o rendimento tributável bruto daquela incidência
 * (salário, pró-labore ou receita do carnê-leão), não a base depois do INSS.
 * Lei nº 9.250/1995, art. 3º-A. O § 1º limita a redução ao imposto da tabela.
 */
export function monthlyReduction(receipts: number, tax: number): number {
  if (tax <= 0 || receipts <= 0) return 0;
  const rule = IRPF_MONTHLY_REDUCTION;
  let raw = 0;
  if (receipts <= rule.fullUntil) raw = rule.fullCap;
  else if (receipts <= rule.phaseOutUntil) {
    raw = rule.phaseOutBase - rule.phaseOutCoefficient * receipts;
  }
  return roundMoney(Math.min(tax, Math.max(0, raw)));
}

export function annualReduction(receipts: number, tax: number): number {
  if (tax <= 0 || receipts <= 0) return 0;
  const rule = IRPF_ANNUAL_REDUCTION;
  let raw = 0;
  if (receipts <= rule.fullUntil) raw = rule.fullCap;
  else if (receipts <= rule.phaseOutUntil) {
    raw = rule.phaseOutBase - rule.phaseOutCoefficient * receipts;
  }
  return roundMoney(Math.min(tax, Math.max(0, raw)));
}

export interface MonthlyIr {
  tax: number;
  beforeReduction: number;
  reduction: number;
  base: number;
  method: "legal" | "simplificado";
}

/** Escolhe dedução legal ou desconto simplificado, o que deixar menos imposto. */
export function monthlyIr(receipts: number, legalDeductions: number): MonthlyIr {
  const legal = finishMonthly(receipts, Math.max(0, receipts - legalDeductions), "legal");
  const simplified = finishMonthly(
    receipts,
    Math.max(0, receipts - IRPF_MONTHLY_SIMPLIFIED_DEDUCTION),
    "simplificado",
  );
  return legal.tax <= simplified.tax ? legal : simplified;
}

function finishMonthly(receipts: number, base: number, method: MonthlyIr["method"]): MonthlyIr {
  const beforeReduction = progressiveTax(base, IRPF_MONTHLY_BRACKETS);
  const reduction = monthlyReduction(receipts, beforeReduction);
  return {
    tax: roundMoney(beforeReduction - reduction),
    beforeReduction,
    reduction,
    base: roundMoney(base),
    method,
  };
}

export interface AnnualIr {
  tax: number;
  beforeReduction: number;
  reduction: number;
  base: number;
  method: "legal" | "simplificado";
  receipts: number;
}

export function annualIr(receipts: number, legalDeductions: number): AnnualIr {
  const legal = finishAnnual(receipts, Math.max(0, receipts - legalDeductions), "legal");
  const simplified = finishAnnual(
    receipts,
    Math.max(0, receipts - IRPF_ANNUAL_SIMPLIFIED_DEDUCTION),
    "simplificado",
  );
  return legal.tax <= simplified.tax ? legal : simplified;
}

function finishAnnual(receipts: number, base: number, method: AnnualIr["method"]): AnnualIr {
  const beforeReduction = progressiveTax(base, IRPF_ANNUAL_BRACKETS);
  const reduction = annualReduction(receipts, beforeReduction);
  return {
    tax: roundMoney(beforeReduction - reduction),
    beforeReduction,
    reduction,
    base: roundMoney(base),
    method,
    receipts: roundMoney(receipts),
  };
}

/**
 * Tributação mínima do art. 16-A ANTES do redutor do art. 16-B.
 * `income` é a soma anual dos rendimentos da base (inclusive isentos que a lei manda incluir).
 * `taxAlreadyPaid` são o IR do ajuste e as retenções definitivas já computadas.
 * Retorna 0 quando a renda não passa de R$ 600.000.
 */
export function minimumTaxBeforeReducer(income: number, taxAlreadyPaid: number): number {
  if (income <= MINIMUM_TAX_ANNUAL.startsAbove) return 0;
  // Art. 16-A, § 2º: Alíquota % = (REND / 60.000) - 10, até o teto de 10%.
  const aliquotaPercent =
    income >= MINIMUM_TAX_ANNUAL.fullRateFrom
      ? MINIMUM_TAX_ANNUAL.fullRate * 100
      : Math.max(0, income / 60_000 - 10);
  const due = roundMoney(income * (aliquotaPercent / 100));
  return roundMoney(Math.max(0, due - taxAlreadyPaid));
}
