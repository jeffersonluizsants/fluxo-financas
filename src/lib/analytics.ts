import type { Group, Transaction } from '../types'
import { addMonths, dateInMonth, dayOf, monthDiff, monthOf } from './date'

export interface TxOccurrence {
  tx: Transaction
  date: string
  key: string
}

/**
 * Retorna as ocorrências de um mês. Lançamentos com recorrência mensal
 * são repetidos a partir do mês inicial, indefinidamente.
 */
export function occurrencesForMonth(transactions: Transaction[], month: string): TxOccurrence[] {
  const out: TxOccurrence[] = []
  for (const tx of transactions) {
    if (tx.recurrence === 'monthly') {
      if (monthOf(tx.date) <= month) {
        out.push({
          tx,
          date: dateInMonth(month, dayOf(tx.date)),
          key: `${tx.id}@${month}`,
        })
      }
    } else if (monthOf(tx.date) === month) {
      out.push({ tx, date: tx.date, key: tx.id })
    }
  }
  return out.sort(
    (a, b) => b.date.localeCompare(a.date) || a.tx.description.localeCompare(b.tx.description),
  )
}

export interface MonthSummary {
  month: string
  income: number
  expense: number
  net: number
  priorityExpense: number
  nonPriorityExpense: number
  expenseByGroup: Record<string, number>
  incomeByGroup: Record<string, number>
  count: number
  savingRate: number
}

export function summarizeMonth(transactions: Transaction[], month: string): MonthSummary {
  const occurrences = occurrencesForMonth(transactions, month)
  let income = 0
  let expense = 0
  let priorityExpense = 0
  let nonPriorityExpense = 0
  const expenseByGroup: Record<string, number> = {}
  const incomeByGroup: Record<string, number> = {}

  for (const { tx } of occurrences) {
    if (tx.type === 'income') {
      income += tx.amount
      incomeByGroup[tx.groupId] = (incomeByGroup[tx.groupId] ?? 0) + tx.amount
    } else {
      expense += tx.amount
      if (tx.priority === 'priority') priorityExpense += tx.amount
      else nonPriorityExpense += tx.amount
      expenseByGroup[tx.groupId] = (expenseByGroup[tx.groupId] ?? 0) + tx.amount
    }
  }

  const net = income - expense
  return {
    month,
    income,
    expense,
    net,
    priorityExpense,
    nonPriorityExpense,
    expenseByGroup,
    incomeByGroup,
    count: occurrences.length,
    savingRate: income > 0 ? (net / income) * 100 : 0,
  }
}

/** Saldo acumulado ao final de um mês (inclui todas as ocorrências até ele). */
export function balanceAtEndOfMonth(
  transactions: Transaction[],
  initialBalance: number,
  month: string,
): number {
  let balance = initialBalance
  for (const tx of transactions) {
    const start = monthOf(tx.date)
    const sign = tx.type === 'income' ? 1 : -1
    if (tx.recurrence === 'monthly') {
      const diff = monthDiff(start, month)
      if (diff >= 0) balance += sign * tx.amount * (diff + 1)
    } else if (start <= month) {
      balance += sign * tx.amount
    }
  }
  return balance
}

/** Saldo considerando apenas ocorrências com data menor ou igual a `iso`. */
export function balanceOn(
  transactions: Transaction[],
  initialBalance: number,
  iso: string,
): number {
  let balance = initialBalance
  const targetMonth = monthOf(iso)
  for (const tx of transactions) {
    const start = monthOf(tx.date)
    const sign = tx.type === 'income' ? 1 : -1
    if (tx.recurrence === 'monthly') {
      if (start > targetMonth) continue
      let m = start
      while (m < targetMonth) {
        balance += sign * tx.amount
        m = addMonths(m, 1)
      }
      if (dateInMonth(targetMonth, dayOf(tx.date)) <= iso) balance += sign * tx.amount
    } else if (tx.date <= iso) {
      balance += sign * tx.amount
    }
  }
  return balance
}

export function fallbackGroup(id: string): Group {
  return {
    id,
    name: 'Sem grupo',
    type: 'expense',
    color: '#94a3b8',
    emoji: '❓',
    budget: 0,
  }
}

export function groupById(groups: Group[], id: string): Group {
  return groups.find((g) => g.id === id) ?? fallbackGroup(id)
}

export interface GroupBreakdownItem {
  group: Group
  amount: number
  count: number
  share: number
}

export function expenseByGroup(
  transactions: Transaction[],
  groups: Group[],
  month: string,
): GroupBreakdownItem[] {
  const summary = summarizeMonth(transactions, month)
  const counts = new Map<string, number>()
  for (const { tx } of occurrencesForMonth(transactions, month)) {
    if (tx.type === 'expense') counts.set(tx.groupId, (counts.get(tx.groupId) ?? 0) + 1)
  }
  return Object.entries(summary.expenseByGroup)
    .map(([groupId, amount]) => ({
      group: groupById(groups, groupId),
      amount,
      count: counts.get(groupId) ?? 0,
      share: summary.expense > 0 ? (amount / summary.expense) * 100 : 0,
    }))
    .sort((a, b) => b.amount - a.amount)
}

export interface BudgetStatus {
  group: Group
  spent: number
  budget: number
  percent: number
  remaining: number
  over: boolean
  count: number
}

export function budgetStatus(
  transactions: Transaction[],
  groups: Group[],
  month: string,
): BudgetStatus[] {
  const summary = summarizeMonth(transactions, month)
  const counts = new Map<string, number>()
  for (const { tx } of occurrencesForMonth(transactions, month)) {
    if (tx.type === 'expense') counts.set(tx.groupId, (counts.get(tx.groupId) ?? 0) + 1)
  }
  return groups
    .filter((g) => g.type === 'expense' && g.budget > 0)
    .map((group) => {
      const spent = summary.expenseByGroup[group.id] ?? 0
      const percent = group.budget > 0 ? (spent / group.budget) * 100 : 0
      return {
        group,
        spent,
        budget: group.budget,
        percent,
        remaining: group.budget - spent,
        over: spent > group.budget,
        count: counts.get(group.id) ?? 0,
      }
    })
    .sort((a, b) => b.percent - a.percent)
}

export function trendPercent(current: number, previous: number): number | null {
  if (!previous) return null
  return ((current - previous) / Math.abs(previous)) * 100
}
