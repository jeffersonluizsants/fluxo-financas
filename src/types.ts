export type TxType = 'income' | 'expense'
export type Priority = 'priority' | 'non_priority'
export type Recurrence = 'once' | 'monthly'
export type PaymentMethod = 'debit' | 'credit'
/** Receita fixa (salário, aluguel) ou não fixa (freelance, vendas). */
export type IncomeKind = 'fixed' | 'variable'
export type Theme = 'light' | 'dark'
export type { ThemePreset } from './lib/theme'

export type InvestmentType =
  | 'cdb'
  | 'tesouro'
  | 'lci_lca'
  | 'poupanca'
  | 'debenture'
  | 'fundo_renda_fixa'
  | 'acoes'
  | 'fii'
  | 'etf'
  | 'bdr'
  | 'fundo_multimercado'
  | 'cripto'
  | 'previdencia'
  | 'coe'
  | 'ouro'
  | 'dolar'
  | 'outro'

export interface Investment {
  id: string
  name: string
  type: InvestmentType
  institution?: string
  /** Valor aplicado (custo de aquisição). */
  invested: number
  /** Valor atual da posição. */
  current: number
  /** Data da aplicação no formato YYYY-MM-DD. */
  date: string
  notes?: string
  createdAt: string
}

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
  /**
   * Data principal no formato YYYY-MM-DD. Para despesas é a data da compra;
   * para receitas, a data de entrada. Para lançamentos mensais, é a primeira
   * ocorrência.
   */
  date: string
  /** Data de vencimento (despesas) ou de recebimento (receitas). Opcional. */
  dueDate?: string
  type: TxType
  groupId: string
  priority: Priority
  recurrence: Recurrence
  /** Forma de pagamento. Padrão: débito. Aplicável a despesas. */
  paymentMethod?: PaymentMethod
  /** Tipo da receita: fixa ou não fixa. Aplicável a receitas. */
  incomeKind?: IncomeKind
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
  /** Carteira de investimentos do usuário. Opcional em dados antigos. */
  investments: Investment[]
}

export type Route =
  | 'dashboard'
  | 'lancamentos'
  | 'investimentos'
  | 'grupos'
  | 'previsao'
  | 'assistente'
  | 'configuracoes'
