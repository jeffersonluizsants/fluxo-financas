import crypto from 'node:crypto'

const TYPES = new Set(['income', 'expense'])
const PRIORITIES = new Set(['priority', 'non_priority'])
const RECURRENCES = new Set(['once', 'monthly'])
const PAYMENT_METHODS = new Set(['debit', 'credit'])
const INCOME_KINDS = new Set(['fixed', 'variable'])
const THEME_PRESETS = new Set(['default', 'ocean', 'sunset', 'forest', 'midnight', 'rose'])
const INVESTMENT_TYPES = new Set([
  'cdb',
  'tesouro',
  'lci_lca',
  'poupanca',
  'debenture',
  'fundo_renda_fixa',
  'acoes',
  'fii',
  'etf',
  'bdr',
  'fundo_multimercado',
  'cripto',
  'previdencia',
  'coe',
  'ouro',
  'dolar',
  'outro',
])
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/
const COLOR_RE = /^#[0-9a-fA-F]{6}$/

const MAX_GROUPS = 200
const MAX_TRANSACTIONS = 20000
const MAX_PAYMENTS = 40000
const MAX_INVESTMENTS = 1000
const MAX_AMOUNT = 1_000_000_000
const MAX_INSTALLMENTS = 60

function text(value, max) {
  return typeof value === 'string' ? value.trim().slice(0, max) : ''
}

function money(value) {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.min(Math.max(0, Math.round(value * 100) / 100), MAX_AMOUNT)
    : null
}

function fallbackGroup(groups, type) {
  return groups.find((group) => group.type === type) ?? groups[0]
}

/**
 * Valida e normaliza o estado vindo do cliente.
 * Retorna um AppState limpo ou null se a estrutura for inválida.
 */
export function sanitizeState(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  if (!Array.isArray(value.groups) || !Array.isArray(value.transactions)) return null
  if (value.groups.length > MAX_GROUPS || value.transactions.length > MAX_TRANSACTIONS) return null

  const groups = []
  const seen = new Set()
  for (const raw of value.groups) {
    if (!raw || typeof raw !== 'object') return null
    const id = text(raw.id, 100)
    const name = text(raw.name, 60)
    const type = TYPES.has(raw.type) ? raw.type : null
    if (!id || !name || !type || seen.has(id)) continue
    seen.add(id)
    const budget = money(raw.budget)
    groups.push({
      id,
      name,
      type,
      color: COLOR_RE.test(raw.color) ? raw.color : '#64748b',
      emoji: text(raw.emoji, 8) || (type === 'income' ? '💰' : '📦'),
      budget: budget ?? 0,
    })
  }

  if (!groups.some((group) => group.type === 'income')) {
    groups.unshift({
      id: 'g-income',
      name: 'Renda',
      type: 'income',
      color: '#14b8a6',
      emoji: '💰',
      budget: 0,
    })
  }
  if (!groups.some((group) => group.type === 'expense')) {
    groups.push({
      id: 'g-other',
      name: 'Outros',
      type: 'expense',
      color: '#64748b',
      emoji: '📦',
      budget: 0,
    })
  }

  const groupIds = new Set(groups.map((group) => group.id))
  const transactions = []
  for (const raw of value.transactions) {
    if (!raw || typeof raw !== 'object') return null
    const type = TYPES.has(raw.type) ? raw.type : null
    const amount = money(raw.amount)
    const date = text(raw.date, 10)
    if (!type || amount === null || amount <= 0 || !DATE_RE.test(date)) continue

    let groupId = text(raw.groupId, 100)
    if (!groupIds.has(groupId)) groupId = fallbackGroup(groups, type).id

    const dueDate = text(raw.dueDate, 10)
    const incomeKind = INCOME_KINDS.has(raw.incomeKind) ? raw.incomeKind : null
    const tx = {
      id: text(raw.id, 100) || crypto.randomUUID(),
      description: text(raw.description, 120) || 'Lançamento',
      amount,
      date,
      type,
      groupId,
      priority: PRIORITIES.has(raw.priority) ? raw.priority : 'priority',
      recurrence: RECURRENCES.has(raw.recurrence) ? raw.recurrence : 'once',
      paymentMethod: PAYMENT_METHODS.has(raw.paymentMethod) ? raw.paymentMethod : 'debit',
      ...(DATE_RE.test(dueDate) ? { dueDate } : {}),
      ...(type === 'income' && incomeKind ? { incomeKind } : {}),
      notes: text(raw.notes, 500) || undefined,
      createdAt: text(raw.createdAt, 40) || new Date().toISOString(),
    }

    const installment = raw.installment
    if (installment && typeof installment === 'object') {
      const total = Number(installment.total)
      const number = Number(installment.number)
      if (
        Number.isInteger(total) &&
        total >= 1 &&
        total <= MAX_INSTALLMENTS &&
        Number.isInteger(number) &&
        number >= 1 &&
        number <= total
      ) {
        tx.installment = {
          id: text(installment.id, 100) || tx.id,
          number,
          total,
        }
      }
    }

    transactions.push(tx)
  }

  const payments = {}
  if (value.payments && typeof value.payments === 'object' && !Array.isArray(value.payments)) {
    for (const [key, paid] of Object.entries(value.payments)) {
      if (typeof paid === 'boolean' && key.length <= 120) payments[key] = paid
    }
  }
  const transactionIds = new Set(transactions.map((tx) => tx.id))
  for (const key of Object.keys(payments)) {
    if (!transactionIds.has(key.split('@')[0])) delete payments[key]
  }
  if (Object.keys(payments).length > MAX_PAYMENTS) return null

  const investments = []
  if (value.investments !== undefined) {
    if (!Array.isArray(value.investments) || value.investments.length > MAX_INVESTMENTS) {
      return null
    }
    for (const raw of value.investments) {
      if (!raw || typeof raw !== 'object') continue
      const name = text(raw.name, 80)
      const invested = money(raw.invested)
      const current = money(raw.current)
      if (!name || invested === null || current === null) continue
      const date = text(raw.date, 10)
      investments.push({
        id: text(raw.id, 100) || crypto.randomUUID(),
        name,
        type: INVESTMENT_TYPES.has(raw.type) ? raw.type : 'outro',
        institution: text(raw.institution, 80) || undefined,
        invested,
        current,
        date: DATE_RE.test(date) ? date : new Date().toISOString().slice(0, 10),
        notes: text(raw.notes, 500) || undefined,
        createdAt: text(raw.createdAt, 40) || new Date().toISOString(),
      })
    }
  }

  const settings = value.settings && typeof value.settings === 'object' ? value.settings : {}
  const initialBalance = money(settings.initialBalance)

  return {
    version: 1,
    groups,
    transactions,
    payments,
    settings: {
      name: text(settings.name, 60),
      initialBalance: initialBalance ?? 0,
    },
    theme: value.theme === 'dark' ? 'dark' : 'light',
    accent: /^#[0-9a-fA-F]{6}$/.test(value.accent) ? value.accent : '#0d9488',
    themePreset: THEME_PRESETS.has(value.themePreset) ? value.themePreset : 'default',
    investments,
  }
}
