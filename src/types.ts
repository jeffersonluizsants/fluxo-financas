export type TxType = 'income' | 'expense'
export type Priority = 'priority' | 'non_priority'
export type Recurrence = 'once' | 'monthly'
export type Theme = 'light' | 'dark'

export interface Group {
  id: string
  name: string
  type: TxType
  color: string
  emoji: string
  /** Orçamento mensal em reais. Zero significa "sem orçamento definido". */
  budget: number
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
  notes?: string
  createdAt: string
}

export interface Settings {
  name: string
  initialBalance: number
}

export interface AppState {
  version: number
  groups: Group[]
  transactions: Transaction[]
  settings: Settings
  theme: Theme
}

export type Route =
  | 'dashboard'
  | 'lancamentos'
  | 'grupos'
  | 'previsao'
  | 'assistente'
  | 'configuracoes'
