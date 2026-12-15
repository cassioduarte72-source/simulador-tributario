import {
  CPP_PATRONAL_RATE,
  INSS_CEILING,
  INSS_CI_RATE_PF,
  INSS_CI_RATE_RETAINED_BY_PJ,
  INSS_EMPLOYEE_BANDS,
  INSS_PARTNER_RATE,
  MINIMUM_WAGE,
} from "../data/constants";
import { roundMoney } from "./money";

/** INSS progressivo do empregado. Portaria MPS/MF nº 13/2026, Anexo II. */
export function employeeInss(grossSalary: number): number {
  if (grossSalary <= 0) return 0;
  const salary = Math.min(grossSalary, INSS_CEILING);
  let previous = 0;
  let tax = 0;
  for (const band of INSS_EMPLOYEE_BANDS) {
    if (salary <= previous) break;
    const slice = Math.min(salary, band.upTo) - previous;
    tax += slice * band.rate;
    previous = band.upTo;
  }
  return roundMoney(tax);
}

export interface IndividualInss {
  /** Base usada depois do teto e do piso. */
  base: number;
  /** Parcela da base atribuída a clientes PJ (retenção de 11%). */
  basePj: number;
  basePf: number;
  amount: number;
  ceilingLeftAfterClt: number;
}

/**
 * Contribuinte individual com vínculo CLT concomitante.
 * A base não pode, somada ao salário CLT, passar do teto.
 * Se não há CLT que já cubra o mínimo e há receita, a base não fica abaixo do salário mínimo.
 * Clientes PJ: 11% retidos. Clientes PF: 20% em GPS.
 */
export function individualInss(
  monthlyRevenue: number,
  cltGross: number,
  pjClientRatio: number,
): IndividualInss {
  const cltBase = Math.min(Math.max(cltGross, 0), INSS_CEILING);
  const ceilingLeft = roundMoney(Math.max(0, INSS_CEILING - cltBase));
  if (monthlyRevenue <= 0 || ceilingLeft <= 0) {
    return { base: 0, basePj: 0, basePf: 0, amount: 0, ceilingLeftAfterClt: ceilingLeft };
  }

  let base = Math.min(monthlyRevenue, ceilingLeft);
  const floor = Math.max(0, MINIMUM_WAGE - Math.min(cltBase, MINIMUM_WAGE));
  if (base < floor) base = Math.min(floor, ceilingLeft);
  base = roundMoney(base);

  const pj = clampRatio(pjClientRatio);
  const basePj = roundMoney(base * pj);
  const basePf = roundMoney(base - basePj);
  const amount = roundMoney(basePj * INSS_CI_RATE_RETAINED_BY_PJ + basePf * INSS_CI_RATE_PF);
  return { base, basePj, basePf, amount, ceilingLeftAfterClt: ceilingLeft };
}

/** INSS do sócio sobre o pró-labore (11%), limitado ao teto restante depois do CLT. */
export function partnerInss(proLabore: number, cltGross: number): { base: number; amount: number } {
  const cltBase = Math.min(Math.max(cltGross, 0), INSS_CEILING);
  const ceilingLeft = Math.max(0, INSS_CEILING - cltBase);
  const base = roundMoney(Math.min(Math.max(proLabore, 0), ceilingLeft));
  return { base, amount: roundMoney(base * INSS_PARTNER_RATE) };
}

/**
 * CPP patronal de 20% da empresa do contribuinte (Lucro Presumido ou Anexo IV).
 * Limitada ao teto do pró-labore pago por esta empresa. O patronal do emprego CLT
 * é da outra empresa e não entra neste custo.
 */
export function patronalCpp(proLabore: number): number {
  const base = Math.min(Math.max(proLabore, 0), INSS_CEILING);
  return roundMoney(base * CPP_PATRONAL_RATE);
}

function clampRatio(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}
