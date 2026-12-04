import type {
  AppState,
  Group,
  Priority,
  Recurrence,
  Theme,
  Transaction,
  TxType,
} from '../types'
import { addMonths, currentMonth, dateInMonth } from './date'
import { DEFAULT_ACCENT } from './color'

export const DEFAULT_GROUPS: Group[] = [
  { id: 'g-income', name: 'Renda', type: 'income', color: '#14b8a6', emoji: '💰', budget: 0 },
  { id: 'g-home', name: 'Moradia', type: 'expense', color: '#6366f1', emoji: '🏠', budget: 2900 },
  { id: 'g-food', name: 'Alimentação', type: 'expense', color: '#10b981', emoji: '🛒', budget: 1600 },
  { id: 'g-transport', name: 'Transporte', type: 'expense', color: '#0ea5e9', emoji: '🚗', budget: 700 },
  { id: 'g-health', name: 'Saúde', type: 'expense', color: '#ef4444', emoji: '💊', budget: 600 },
  { id: 'g-education', name: 'Educação', type: 'expense', color: '#8b5cf6', emoji: '📚', budget: 450 },
  { id: 'g-leisure', name: 'Lazer', type: 'expense', color: '#f59e0b', emoji: '🎮', budget: 650 },
  { id: 'g-subs', name: 'Assinaturas', type: 'expense', color: '#ec4899', emoji: '📺', budget: 180 },
  { id: 'g-other', name: 'Outros', type: 'expense', color: '#64748b', emoji: '📦', budget: 400 },
]

type SeedRow = [
  description: string,
  amount: number,
  day: number,
  type: TxType,
  groupId: string,
  priority?: Priority,
  recurrence?: Recurrence,
  notes?: string,
]

const RECURRING: SeedRow[] = [
  ['Salário', 7800, 5, 'income', 'g-income', 'priority', 'monthly'],
  ['Aluguel', 2100, 10, 'expense', 'g-home', 'priority', 'monthly'],
  ['Condomínio', 480, 10, 'expense', 'g-home', 'priority', 'monthly'],
  ['Energia elétrica', 198.5, 15, 'expense', 'g-home', 'priority', 'monthly'],
  ['Internet', 119.9, 12, 'expense', 'g-home', 'priority', 'monthly'],
  ['Plano de saúde', 389, 20, 'expense', 'g-health', 'priority', 'monthly'],
  ['Curso de inglês', 320, 7, 'expense', 'g-education', 'priority', 'monthly'],
  ['Academia', 119, 6, 'expense', 'g-health', 'non_priority', 'monthly'],
  ['Streaming', 55.9, 8, 'expense', 'g-subs', 'non_priority', 'monthly'],
  ['Música', 21.9, 8, 'expense', 'g-subs', 'non_priority', 'monthly'],
]

const ONE_OFFS: Record<number, SeedRow[]> = {
  4: [
    ['Supermercado', 512.4, 3, 'expense', 'g-food'],
    ['Supermercado', 387.9, 17, 'expense', 'g-food'],
    ['Combustível', 320, 9, 'expense', 'g-transport'],
    ['Farmácia', 84.5, 14, 'expense', 'g-health'],
    ['Restaurante', 146.7, 21, 'expense', 'g-food', 'non_priority'],
    ['Cinema', 62, 24, 'expense', 'g-leisure', 'non_priority'],
    ['Compras online', 289.9, 19, 'expense', 'g-leisure', 'non_priority'],
    ['Freelance', 950, 28, 'income', 'g-income', 'priority', 'once', 'Projeto de design'],
  ],
  3: [
    ['Supermercado', 468.2, 4, 'expense', 'g-food'],
    ['Feira', 92.3, 11, 'expense', 'g-food'],
    ['Supermercado', 421.6, 19, 'expense', 'g-food'],
    ['Combustível', 298, 8, 'expense', 'g-transport'],
    ['Uber', 74.9, 22, 'expense', 'g-transport', 'non_priority'],
    ['Farmácia', 57.8, 13, 'expense', 'g-health'],
    ['iFood', 118.9, 26, 'expense', 'g-food', 'non_priority'],
    ['Bar com amigos', 134.5, 29, 'expense', 'g-leisure', 'non_priority'],
    ['Curso online', 89.9, 15, 'expense', 'g-education', 'non_priority'],
    ['Ingressos', 180, 20, 'expense', 'g-leisure', 'non_priority'],
    ['Freelance', 1800, 27, 'income', 'g-income', 'priority', 'once', 'Consultoria'],
  ],
  2: [
    ['Supermercado', 553.7, 2, 'expense', 'g-food'],
    ['Supermercado', 398.4, 16, 'expense', 'g-food'],
    ['Feira', 118.6, 10, 'expense', 'g-food'],
    ['Combustível', 356, 7, 'expense', 'g-transport'],
    ['Estacionamento', 45, 18, 'expense', 'g-transport'],
    ['Farmácia', 96.2, 12, 'expense', 'g-health'],
    ['Restaurante japonês', 189.9, 23, 'expense', 'g-food', 'non_priority'],
    ['Show', 240, 25, 'expense', 'g-leisure', 'non_priority'],
    ['Presente', 150, 20, 'expense', 'g-other', 'non_priority'],
    ['Jantar especial', 260, 21, 'expense', 'g-food', 'non_priority'],
    ['Freelance', 1200, 26, 'income', 'g-income', 'priority', 'once', 'Landing page'],
  ],
  1: [
    ['Supermercado', 589.3, 5, 'expense', 'g-food'],
    ['Supermercado', 442.8, 19, 'expense', 'g-food'],
    ['Feira', 105.4, 12, 'expense', 'g-food'],
    ['Combustível', 341.7, 9, 'expense', 'g-transport'],
    ['Farmácia', 72.3, 14, 'expense', 'g-health'],
    ['iFood', 97.5, 22, 'expense', 'g-food', 'non_priority'],
    ['Cinema', 74, 27, 'expense', 'g-leisure', 'non_priority'],
    ['Livraria', 64.9, 17, 'expense', 'g-education', 'non_priority'],
    ['Compras online', 349.9, 23, 'expense', 'g-other', 'non_priority'],
    ['Freelance', 800, 25, 'income', 'g-income', 'priority', 'once', 'Manutenção de site'],
  ],
  0: [
    ['Supermercado', 612.9, 3, 'expense', 'g-food'],
    ['Supermercado', 356.4, 17, 'expense', 'g-food'],
    ['Feira', 88.7, 10, 'expense', 'g-food'],
    ['Combustível', 365.2, 8, 'expense', 'g-transport'],
    ['Farmácia', 63.9, 12, 'expense', 'g-health'],
    ['Restaurante', 178.6, 15, 'expense', 'g-food', 'non_priority'],
    ['iFood', 84.9, 21, 'expense', 'g-food', 'non_priority'],
    ['Compras online', 279.9, 18, 'expense', 'g-other', 'non_priority'],
    ['Freelance', 1500, 24, 'income', 'g-income', 'priority', 'once', 'Consultoria'],
  ],
}

const FUTURE: SeedRow[] = [
  ['Viagem planejada', 4800, 20, 'expense', 'g-leisure', 'non_priority', 'once', 'Reserva para as férias'],
  ['Manutenção do carro', 1900, 10, 'expense', 'g-transport', 'priority', 'once', 'Revisão e pneus'],
  ['Matrícula e materiais', 1200, 5, 'expense', 'g-education', 'priority', 'once'],
]

export function createSeedState(theme: Theme = 'light'): AppState {
  const base = currentMonth()
  const transactions: Transaction[] = []
  let seq = 0

  const add = (row: SeedRow, month: string) => {
    const [description, amount, day, type, groupId, priority, recurrence, notes] = row
    seq += 1
    const date = dateInMonth(month, day)
    transactions.push({
      id: `seed-${seq}`,
      description,
      amount,
      date,
      type,
      groupId,
      priority: type === 'income' ? 'priority' : (priority ?? 'priority'),
      recurrence: recurrence ?? 'once',
      notes,
      createdAt: `${date}T12:00:00.000Z`,
    })
  }

  for (const row of RECURRING) add(row, addMonths(base, -4))
  for (let back = 4; back >= 0; back--) {
    for (const row of ONE_OFFS[back] ?? []) add(row, addMonths(base, -back))
  }
  add(FUTURE[0], addMonths(base, 1))
  add(FUTURE[1], addMonths(base, 2))
  add(FUTURE[2], addMonths(base, 2))

  return {
    version: 1,
    groups: DEFAULT_GROUPS.map((g) => ({ ...g })),
    transactions,
    payments: {},
    settings: { name: 'Marina', initialBalance: 8450 },
    theme,
    accent: DEFAULT_ACCENT,
    themePreset: 'default',
    investments: [],
  }
}

export function createEmptyState(theme: Theme = 'light'): AppState {
  return {
    version: 1,
    groups: [
      { id: 'g-income', name: 'Renda', type: 'income', color: '#14b8a6', emoji: '💰', budget: 0 },
      { id: 'g-other', name: 'Outros', type: 'expense', color: '#64748b', emoji: '📦', budget: 0 },
    ],
    transactions: [],
    payments: {},
    settings: { name: '', initialBalance: 0 },
    accent: DEFAULT_ACCENT,
    themePreset: 'default',
    investments: [],
    theme,
  }
}
