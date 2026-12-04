import type { TransactionInput } from '../types'
import { addMonths, dateInMonth, dayOf, monthOf } from './date'
import { round2 } from './money'

type InstallmentBase = Omit<TransactionInput, 'amount' | 'date' | 'paid' | 'installment'>

/**
 * Divide um lançamento em parcelas mensais. A última parcela absorve a
 * diferença de arredondamento para que a soma seja exatamente o valor original.
 */
export function buildInstallments(
  base: InstallmentBase,
  amount: number,
  date: string,
  count: number,
  planId: string,
  paid: boolean,
): TransactionInput[] {
  const perParcel = round2(amount / count)
  let allocated = 0
  const { dueDate, ...baseWithoutDueDate } = base

  return Array.from({ length: count }, (_, index) => {
    const number = index + 1
    const value = number === count ? round2(amount - allocated) : perParcel
    allocated = round2(allocated + value)

    return {
      ...baseWithoutDueDate,
      ...(dueDate
        ? { dueDate: dateInMonth(addMonths(monthOf(dueDate), index), dayOf(dueDate)) }
        : {}),
      amount: value,
      date: dateInMonth(addMonths(monthOf(date), index), dayOf(date)),
      installment: { id: planId, number, total: count },
      paid,
    }
  })
}
