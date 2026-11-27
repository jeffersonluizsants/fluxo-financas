import type { Transaction } from '../types'
import { addMonths, monthOf } from './date'
import { balanceAtEndOfMonth, occurrencesForMonth } from './analytics'
import { round2 } from './money'

export interface ForecastOptions {
  /** Mês inicial da projeção (normalmente o próximo mês). */
  startMonth: string
  months: number
  /** Percentual de corte aplicado aos gastos não prioritários (0 a 100). */
  cutNonPriority: number
  /** Crescimento mensal da renda em %. */
  incomeGrowth: number
  /** Inflação mensal aplicada às despesas em %. */
  inflation: number
}

export interface ForecastRow {
  month: string
  income: number
  expense: number
  fixedExpense: number
  variableExpense: number
  net: number
  balance: number
  nonPriorityExpense: number
}

export interface ForecastAverages {
  variableIncome: number
  variablePriorityExpense: number
  variableNonPriorityExpense: number
  fixedExpense: number
  recurringIncome: number
}

export interface ForecastResult {
  rows: ForecastRow[]
  startMonth: string
  balanceStart: number
  endBalance: number
  avgNet: number
  minBalance: { month: string; balance: number }
  negativeMonths: string[]
  totalIncome: number
  totalExpense: number
  nonPriorityTotal: number
  savings: number
  averages: ForecastAverages
}

function averageBaseline(transactions: Transaction[], startMonth: string): ForecastAverages {
  const windowMonths = [
    addMonths(startMonth, -1),
    addMonths(startMonth, -2),
    addMonths(startMonth, -3),
  ]
  let variableIncome = 0
  let priority = 0
  let nonPriority = 0
  for (const month of windowMonths) {
    for (const { tx } of occurrencesForMonth(transactions, month)) {
      if (tx.recurrence !== 'once') continue
      if (tx.type === 'income') variableIncome += tx.amount
      else if (tx.priority === 'priority') priority += tx.amount
      else nonPriority += tx.amount
    }
  }

  let fixedExpense = 0
  let recurringIncome = 0
  for (const tx of transactions) {
    if (tx.recurrence !== 'monthly' || monthOf(tx.date) > startMonth) continue
    if (tx.type === 'income') recurringIncome += tx.amount
    else fixedExpense += tx.amount
  }

  return {
    variableIncome: variableIncome / 3,
    variablePriorityExpense: priority / 3,
    variableNonPriorityExpense: nonPriority / 3,
    fixedExpense,
    recurringIncome,
  }
}

export function buildForecast(
  transactions: Transaction[],
  initialBalance: number,
  options: ForecastOptions,
): ForecastResult {
  const { startMonth, months, cutNonPriority, incomeGrowth, inflation } = options
  const cut = Math.min(Math.max(cutNonPriority, 0), 100) / 100
  const averages = averageBaseline(transactions, startMonth)
  const balanceStart = balanceAtEndOfMonth(transactions, initialBalance, addMonths(startMonth, -1))

  let balance = balanceStart
  let totalIncome = 0
  let totalExpense = 0
  let nonPriorityTotal = 0
  let savings = 0
  const rows: ForecastRow[] = []

  for (let i = 0; i < months; i++) {
    const month = addMonths(startMonth, i)
    const inflationFactor = Math.pow(1 + inflation / 100, i)
    const growthFactor = Math.pow(1 + incomeGrowth / 100, i)

    let recurringIncome = 0
    let recurringFixed = 0
    let recurringNonPriority = 0
    for (const tx of transactions) {
      if (tx.recurrence !== 'monthly' || monthOf(tx.date) > month) continue
      if (tx.type === 'income') recurringIncome += tx.amount
      else if (tx.priority === 'priority') recurringFixed += tx.amount
      else recurringNonPriority += tx.amount
    }

    let plannedIncome = 0
    let plannedPriority = 0
    let plannedNonPriority = 0
    for (const tx of transactions) {
      if (tx.recurrence !== 'once' || monthOf(tx.date) !== month) continue
      if (tx.type === 'income') plannedIncome += tx.amount
      else if (tx.priority === 'priority') plannedPriority += tx.amount
      else plannedNonPriority += tx.amount
    }

    const basePriority = (recurringFixed + averages.variablePriorityExpense) * inflationFactor
    const baseNonPriority = (recurringNonPriority + averages.variableNonPriorityExpense) * inflationFactor
    const nonPriorityBeforeCut = baseNonPriority + plannedNonPriority
    const nonPriorityAfterCut = nonPriorityBeforeCut * (1 - cut)

    const income = (recurringIncome + averages.variableIncome) * growthFactor + plannedIncome
    const fixedExpense = recurringFixed * inflationFactor
    const variableExpense =
      averages.variablePriorityExpense * inflationFactor +
      averages.variableNonPriorityExpense * inflationFactor * (1 - cut) +
      plannedPriority +
      plannedNonPriority * (1 - cut)
    const expense = fixedExpense + variableExpense
    const net = income - expense
    balance += net

    nonPriorityTotal += nonPriorityBeforeCut
    savings += nonPriorityBeforeCut - nonPriorityAfterCut
    totalIncome += income
    totalExpense += expense

    rows.push({
      month,
      income: round2(income),
      expense: round2(expense),
      fixedExpense: round2(fixedExpense),
      variableExpense: round2(variableExpense),
      net: round2(net),
      balance: round2(balance),
      nonPriorityExpense: round2(nonPriorityBeforeCut),
    })
  }

  const minBalance = rows.reduce(
    (min, row) => (row.balance < min.balance ? { month: row.month, balance: row.balance } : min),
    { month: addMonths(startMonth, -1), balance: balanceStart },
  )

  return {
    rows,
    startMonth,
    balanceStart,
    endBalance: round2(balance),
    avgNet: rows.length ? round2(rows.reduce((sum, r) => sum + r.net, 0) / rows.length) : 0,
    minBalance,
    negativeMonths: rows.filter((r) => r.balance < 0).map((r) => r.month),
    totalIncome: round2(totalIncome),
    totalExpense: round2(totalExpense),
    nonPriorityTotal: round2(nonPriorityTotal),
    savings: round2(savings),
    averages: {
      variableIncome: round2(averages.variableIncome),
      variablePriorityExpense: round2(averages.variablePriorityExpense),
      variableNonPriorityExpense: round2(averages.variableNonPriorityExpense),
      fixedExpense: round2(averages.fixedExpense),
      recurringIncome: round2(averages.recurringIncome),
    },
  }
}
