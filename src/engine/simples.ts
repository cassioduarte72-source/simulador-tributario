import { ANEXO_III, ANEXO_IV, ANEXO_V, FATOR_R, type SimplesBracket } from "../data/constants";
import { roundMoney } from "./money";

export type AnnexId = "III" | "IV" | "V";

export function bracketsOf(annex: AnnexId): readonly SimplesBracket[] {
  if (annex === "III") return ANEXO_III;
  if (annex === "IV") return ANEXO_IV;
  return ANEXO_V;
}

export interface EffectiveRate {
  annex: AnnexId;
  nominal: number;
  deduction: number;
  effective: number;
  bracketUpTo: number;
  issOutside: boolean;
}

/** Alíquota efetiva = (RBT12 × nominal − parcela a deduzir) / RBT12. LC 123, art. 18, § 1º-A. */
export function effectiveRate(rbt12: number, annex: AnnexId): EffectiveRate {
  const brackets = bracketsOf(annex);
  const bracket = brackets.find((item) => rbt12 <= item.upTo) ?? brackets[brackets.length - 1];
  const effective = rbt12 <= 0 ? bracket.nominal : (rbt12 * bracket.nominal - bracket.deduction) / rbt12;
  return {
    annex,
    nominal: bracket.nominal,
    deduction: bracket.deduction,
    effective,
    bracketUpTo: bracket.upTo,
    issOutside: bracket.issOutside,
  };
}

export function dasAmount(monthlyRevenue: number, rbt12: number, annex: AnnexId): number {
  const rate = effectiveRate(rbt12, annex);
  return roundMoney(monthlyRevenue * rate.effective);
}

/** Folha / RBT12. Com faturamento estável e só pró-labore, equivale a pró-labore / receita do mês. */
export function fatorR(payroll12: number, rbt12: number): number {
  if (rbt12 <= 0) return 0;
  return payroll12 / rbt12;
}

export function annexFromFatorR(ratio: number): AnnexId {
  return ratio >= FATOR_R - 1e-6 ? "III" : "V";
}
