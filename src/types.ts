export type TxType = 'income' | 'expense'
export type Priority = 'priority' | 'non_priority'
export type Recurrence = 'once' | 'monthly'
export type PaymentMethod = 'debit' | 'credit'
export type Theme = 'light' | 'dark'
export type { ThemePreset } from './lib/theme'

export interface Group {
  id: string
  name: string
  type: TxType
  color: string
  emoji: string
  /** Orçamento mensal em reais. Zero significa "sem orçamento definido". */
  budget: number
}

export interface InstallmentInfo {
  /** Identificador compartilhado por todas as parcelas do mesmo plano. */
  id: string
  number: number
  total: number
}

export interface Transaction {
  id: string
  description: string
  amount: number
  /** Data no formato YYYY-MM-DD. Para lançamentos mensais, é a primeira ocorrência. */
  date: string
  type: TxType
  groupId: string
  priority: Priority
  recurrence: Recurrence
  /** Forma de pagamento. Padrão: débito. */
  paymentMethod?: PaymentMethod
  /** Preenchido quando o lançamento faz parte de um parcelamento. */
  installment?: InstallmentInfo
  notes?: string
  createdAt: string
}

/** Dados enviados ao criar um lançamento. `paid` define a situação inicial. */
export type TransactionInput = Omit<Transaction, 'id' | 'createdAt'> & { paid?: boolean }

export interface Settings {
  name: string
  initialBalance: number
}

export interface AppState {
  version: number
  groups: Group[]
  transactions: Transaction[]
  /**
   * Situação de pagamento por ocorrência: `id` (lançamento único/base) ou
   * `id@YYYY-MM` (ocorrência específica de um lançamento fixo mensal).
   * Ausência significa "pago", preservando o comportamento dos dados antigos.
   */
  payments: Record<string, boolean>
  settings: Settings
  theme: Theme
  accent: string
  /** Preset de tema (cores de fundo/sidebar). Opcional, default 'default'. */
  themePreset?: string
}

export type Route =
  | 'dashboard'
  | 'lancamentos'
  | 'grupos'
  | 'previsao'
  | 'assistente'
  | 'configuracoes'
