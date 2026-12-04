import type { InvestmentType } from '../types'

export interface InvestmentTypeOption {
  value: InvestmentType
  label: string
  group: string
}

/**
 * Catálogo de classes de investimento disponíveis no cadastro.
 * Mantido no cliente e validado no servidor sem alterar o banco.
 */
export const INVESTMENT_TYPE_OPTIONS: InvestmentTypeOption[] = [
  { value: 'tesouro', label: 'Tesouro Direto', group: 'Renda fixa' },
  { value: 'cdb', label: 'CDB', group: 'Renda fixa' },
  { value: 'lci_lca', label: 'LCI / LCA', group: 'Renda fixa' },
  { value: 'poupanca', label: 'Poupança', group: 'Renda fixa' },
  { value: 'debenture', label: 'Debêntures', group: 'Renda fixa' },
  { value: 'fundo_renda_fixa', label: 'Fundo de renda fixa', group: 'Renda fixa' },
  { value: 'acoes', label: 'Ações', group: 'Renda variável' },
  { value: 'fii', label: 'Fundos imobiliários (FIIs)', group: 'Renda variável' },
  { value: 'etf', label: 'ETFs', group: 'Renda variável' },
  { value: 'bdr', label: 'BDRs', group: 'Renda variável' },
  { value: 'fundo_multimercado', label: 'Fundo multimercado', group: 'Fundos' },
  { value: 'cripto', label: 'Criptomoedas', group: 'Alternativos' },
  { value: 'ouro', label: 'Ouro', group: 'Alternativos' },
  { value: 'dolar', label: 'Dólar / moeda estrangeira', group: 'Alternativos' },
  { value: 'coe', label: 'COE', group: 'Alternativos' },
  { value: 'previdencia', label: 'Previdência privada', group: 'Previdência' },
  { value: 'outro', label: 'Outros', group: 'Outros' },
]

export const INVESTMENT_TYPE_GROUPS = Array.from(
  new Set(INVESTMENT_TYPE_OPTIONS.map((option) => option.group)),
)

const LABELS = new Map(INVESTMENT_TYPE_OPTIONS.map((option) => [option.value, option.label]))
const GROUPS = new Map(INVESTMENT_TYPE_OPTIONS.map((option) => [option.value, option.group]))
const VALUES = new Set(INVESTMENT_TYPE_OPTIONS.map((option) => option.value))

export function investmentTypeLabel(type: string): string {
  return LABELS.get(type as InvestmentType) ?? 'Outros'
}

export function investmentTypeGroup(type: string): string {
  return GROUPS.get(type as InvestmentType) ?? 'Outros'
}

export function normalizeInvestmentType(value: unknown): InvestmentType {
  return typeof value === 'string' && VALUES.has(value as InvestmentType)
    ? (value as InvestmentType)
    : 'outro'
}

function validRate(annualRate: number): number {
  return Number.isFinite(annualRate) ? Math.max(-99.99, annualRate) : 0
}

function validMonths(months: number): number {
  return Number.isFinite(months) ? Math.max(0, Math.floor(months)) : 0
}

/** Taxa mensal equivalente a uma taxa anual efetiva. */
export function monthlyRateFromAnnual(annualRate: number): number {
  return Math.pow(1 + validRate(annualRate) / 100, 1 / 12) - 1
}

export interface CompoundResult {
  finalValue: number
  totalInvested: number
  interest: number
  monthlyRate: number
}

/**
 * Juros compostos com aporte mensal no fim de cada mês.
 */
export function compoundInterest(
  initial: number,
  monthlyContribution: number,
  annualRate: number,
  months: number,
): CompoundResult {
  const n = validMonths(months)
  const r = monthlyRateFromAnnual(annualRate)
  const start = Number.isFinite(initial) ? Math.max(0, initial) : 0
  const aporte = Number.isFinite(monthlyContribution) ? Math.max(0, monthlyContribution) : 0

  let finalValue: number
  if (n === 0) {
    finalValue = start
  } else if (Math.abs(r) < 1e-12) {
    finalValue = start + aporte * n
  } else {
    const factor = Math.pow(1 + r, n)
    finalValue = start * factor + aporte * ((factor - 1) / r)
  }

  const totalInvested = start + aporte * n
  return {
    finalValue,
    totalInvested,
    interest: finalValue - totalInvested,
    monthlyRate: r,
  }
}

/** Alíquota regressiva de IR para renda fixa (dias corridos aproximados por mês). */
export function incomeTaxRateForMonths(months: number): number {
  const n = validMonths(months)
  if (n <= 6) return 22.5
  if (n <= 12) return 20
  if (n <= 24) return 17.5
  return 15
}

export interface FixedIncomeResult {
  grossValue: number
  tax: number
  netValue: number
  grossReturn: number
  netReturn: number
  taxRate: number
  monthlyRate: number
}

/**
 * Simulação de renda fixa com IR regressivo.
 * `taxExempt` deve ser usado para LCI/LCA, poupança e outros isentos.
 */
export function fixedIncome(
  amount: number,
  annualRate: number,
  months: number,
  taxExempt: boolean,
): FixedIncomeResult {
  const start = Number.isFinite(amount) ? Math.max(0, amount) : 0
  const n = validMonths(months)
  const r = monthlyRateFromAnnual(annualRate)
  const grossValue = start * Math.pow(1 + r, n)
  const grossProfit = Math.max(0, grossValue - start)
  const taxRate = taxExempt ? 0 : incomeTaxRateForMonths(n)
  const tax = grossProfit * (taxRate / 100)
  const netValue = grossValue - tax

  return {
    grossValue,
    tax,
    netValue,
    grossReturn: start > 0 ? (grossValue / start - 1) * 100 : 0,
    netReturn: start > 0 ? (netValue / start - 1) * 100 : 0,
    taxRate,
    monthlyRate: r,
  }
}

export interface RetirementResult {
  requiredCapital: number
  futureValueCurrent: number
  monthlyContribution: number
  totalContributed: number
  interest: number
  monthlyRate: number
}

/**
 * Calcula o capital necessário para gerar uma renda mensal perpétua e o
 * aporte mensal para chegar lá partindo do capital atual.
 */
export function retirementPlan(
  desiredMonthlyIncome: number,
  annualRate: number,
  currentCapital: number,
  months: number,
): RetirementResult {
  const income = Number.isFinite(desiredMonthlyIncome) ? Math.max(0, desiredMonthlyIncome) : 0
  const current = Number.isFinite(currentCapital) ? Math.max(0, currentCapital) : 0
  const n = validMonths(months)
  const r = monthlyRateFromAnnual(annualRate)
  const requiredCapital = r > 0 ? income / r : Number.POSITIVE_INFINITY
  const futureValueCurrent = current * Math.pow(1 + r, n)

  let monthlyContribution = 0
  if (Number.isFinite(requiredCapital)) {
    const remaining = Math.max(0, requiredCapital - futureValueCurrent)
    if (remaining > 0 && n > 0) {
      monthlyContribution =
        Math.abs(r) < 1e-12
          ? remaining / n
          : (remaining * r) / (Math.pow(1 + r, n) - 1)
    }
  }

  const totalContributed = current + monthlyContribution * n
  return {
    requiredCapital,
    futureValueCurrent,
    monthlyContribution,
    totalContributed,
    interest: Number.isFinite(requiredCapital) ? requiredCapital - totalContributed : 0,
    monthlyRate: r,
  }
}
