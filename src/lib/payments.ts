import type { AppState, Transaction } from '../types'

/**
 * Situação de pagamento de uma ocorrência. O valor específico do mês tem
 * prioridade sobre o valor base do lançamento; sem registro, considera-se pago.
 */
export function isPaid(state: AppState, key: string, tx: Transaction): boolean {
  return state.payments[key] ?? state.payments[tx.id] ?? true
}

/** Chave usada no mapa de pagamentos para uma ocorrência. */
export function occurrenceKey(id: string, month?: string): string {
  return month ? `${id}@${month}` : id
}

/** Recupera o id do lançamento a partir da chave da ocorrência. */
export function transactionIdFromKey(key: string): string {
  return key.split('@')[0]
}
