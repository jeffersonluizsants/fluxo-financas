/**
 * Estado inicial de uma conta nova: grupos prontos, sem lançamentos.
 * O usuário pode começar do zero ou carregar a demonstração em Configurações.
 */
export const STARTER_GROUPS = [
  { id: 'g-income', name: 'Renda', type: 'income', color: '#14b8a6', emoji: '💰', budget: 0 },
  { id: 'g-home', name: 'Moradia', type: 'expense', color: '#6366f1', emoji: '🏠', budget: 0 },
  { id: 'g-food', name: 'Alimentação', type: 'expense', color: '#10b981', emoji: '🛒', budget: 0 },
  { id: 'g-transport', name: 'Transporte', type: 'expense', color: '#0ea5e9', emoji: '🚗', budget: 0 },
  { id: 'g-health', name: 'Saúde', type: 'expense', color: '#ef4444', emoji: '💊', budget: 0 },
  { id: 'g-education', name: 'Educação', type: 'expense', color: '#8b5cf6', emoji: '📚', budget: 0 },
  { id: 'g-leisure', name: 'Lazer', type: 'expense', color: '#f59e0b', emoji: '🎮', budget: 0 },
  { id: 'g-subs', name: 'Assinaturas', type: 'expense', color: '#ec4899', emoji: '📺', budget: 0 },
  { id: 'g-other', name: 'Outros', type: 'expense', color: '#64748b', emoji: '📦', budget: 0 },
]

export function createStarterState(name = '') {
  return {
    version: 1,
    groups: STARTER_GROUPS.map((group) => ({ ...group })),
    transactions: [],
    payments: {},
    settings: { name, initialBalance: 0 },
    theme: 'light',
    accent: '#0d9488',
    themePreset: 'default',
    investments: [],
  }
}
