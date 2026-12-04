import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import type {
  AppState,
  Group,
  Investment,
  Settings,
  Theme,
  Transaction,
  TransactionInput,
} from './types'
import { createEmptyState, createSeedState } from './lib/seed'
import { uid } from './lib/id'
import { setMoneyHidden } from './lib/money'
import { DEFAULT_ACCENT, isValidHex, applyAccent } from './lib/color'
import { applyThemePreset, isValidThemePreset } from './lib/theme'
import { normalizeInvestmentType } from './lib/investments'
import { ApiError, api, type SessionUser } from './lib/api'

export const STORAGE_KEY = 'fluxo.state.v1'
export const THEME_KEY = 'fluxo.theme'
export const PRIVACY_KEY = 'fluxo.privacy'

export type AuthStatus = 'loading' | 'anonymous' | 'ready' | 'error'
export type SyncStatus = 'idle' | 'saving' | 'saved' | 'error'

function readTheme(): Theme {
  try {
    const stored = localStorage.getItem(THEME_KEY)
    if (stored === 'dark' || stored === 'light') return stored
  } catch {
    // localStorage indisponível
  }
  if (typeof document !== 'undefined') {
    return document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light'
  }
  return 'light'
}

function readPrivacy(): boolean {
  try {
    return localStorage.getItem(PRIVACY_KEY) === '1'
  } catch {
    return false
  }
}

export function isValidState(value: unknown): value is AppState {
  if (!value || typeof value !== 'object') return false
  const v = value as Record<string, unknown>
  if (!Array.isArray(v.groups) || !Array.isArray(v.transactions)) return false
  if (!v.settings || typeof v.settings !== 'object') return false
  if (v.accent !== undefined && !isValidHex(v.accent)) return false
  const settings = v.settings as Record<string, unknown>
  if (typeof settings.initialBalance !== 'number' || !Number.isFinite(settings.initialBalance)) {
    return false
  }

  if (v.payments !== undefined) {
    if (!v.payments || typeof v.payments !== 'object' || Array.isArray(v.payments)) return false
    if (!Object.values(v.payments).every((paid) => typeof paid === 'boolean')) return false
  }

  const groupsOk = v.groups.every((item) => {
    if (!item || typeof item !== 'object') return false
    const g = item as Record<string, unknown>
    return (
      typeof g.id === 'string' &&
      typeof g.name === 'string' &&
      (g.type === 'income' || g.type === 'expense') &&
      typeof g.color === 'string' &&
      typeof g.emoji === 'string' &&
      typeof g.budget === 'number'
    )
  })
  if (!groupsOk) return false

  if (v.investments !== undefined) {
    if (!Array.isArray(v.investments)) return false
    const investmentsOk = v.investments.every((item) => {
      if (!item || typeof item !== 'object') return false
      const inv = item as Record<string, unknown>
      return (
        typeof inv.id === 'string' &&
        typeof inv.name === 'string' &&
        typeof inv.type === 'string' &&
        typeof inv.invested === 'number' &&
        Number.isFinite(inv.invested) &&
        inv.invested >= 0 &&
        typeof inv.current === 'number' &&
        Number.isFinite(inv.current) &&
        inv.current >= 0 &&
        typeof inv.date === 'string' &&
        /^\d{4}-\d{2}-\d{2}$/.test(inv.date)
      )
    })
    if (!investmentsOk) return false
  }

  return v.transactions.every((item) => {
    if (!item || typeof item !== 'object') return false
    const t = item as Record<string, unknown>
    if (
      typeof t.id !== 'string' ||
      typeof t.description !== 'string' ||
      typeof t.amount !== 'number' ||
      !Number.isFinite(t.amount) ||
      typeof t.date !== 'string' ||
      !/^\d{4}-\d{2}-\d{2}$/.test(t.date) ||
      (t.type !== 'income' && t.type !== 'expense') ||
      typeof t.groupId !== 'string' ||
      (t.priority !== 'priority' && t.priority !== 'non_priority') ||
      (t.recurrence !== 'once' && t.recurrence !== 'monthly') ||
      (t.paymentMethod !== undefined && t.paymentMethod !== 'debit' && t.paymentMethod !== 'credit') ||
      (t.dueDate !== undefined &&
        (typeof t.dueDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(t.dueDate))) ||
      (t.incomeKind !== undefined && t.incomeKind !== 'fixed' && t.incomeKind !== 'variable')
    ) {
      return false
    }
    if (t.installment === undefined) return true
    if (!t.installment || typeof t.installment !== 'object') return false
    const i = t.installment as Record<string, unknown>
    return (
      typeof i.id === 'string' &&
      Number.isInteger(i.number) &&
      Number.isInteger(i.total) &&
      (i.number as number) >= 1 &&
      (i.total as number) >= (i.number as number) &&
      (i.total as number) <= 60
    )
  })
}

function normalizeState(state: AppState): AppState {
  const groups: Group[] = state.groups.map((g) => ({
    ...g,
    budget: Number.isFinite(g.budget) ? Math.max(0, g.budget) : 0,
  }))
  if (!groups.some((g) => g.type === 'income')) {
    groups.push({
      id: 'g-income',
      name: 'Renda',
      type: 'income',
      color: '#14b8a6',
      emoji: '💰',
      budget: 0,
    })
  }
  if (!groups.some((g) => g.type === 'expense')) {
    groups.push({
      id: 'g-other',
      name: 'Outros',
      type: 'expense',
      color: '#64748b',
      emoji: '📦',
      budget: 0,
    })
  }

  const groupIds = new Set(groups.map((g) => g.id))
  const transactions = state.transactions.map((t) => {
    const withGroup = groupIds.has(t.groupId)
      ? t
      : {
          ...t,
          groupId: (groups.find((g) => g.type === t.type) ?? groups[0]).id,
        }

    let installment: Transaction['installment']
    if (t.installment) {
      const { id, number, total } = t.installment
      if (
        typeof id === 'string' &&
        Number.isInteger(number) &&
        Number.isInteger(total) &&
        number >= 1 &&
        total >= number &&
        total <= 60
      ) {
        installment = { id, number, total }
      }
    }

    const dueDate =
      typeof t.dueDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(t.dueDate)
        ? t.dueDate
        : undefined
    const incomeKind =
      t.type === 'income' && (t.incomeKind === 'fixed' || t.incomeKind === 'variable')
        ? t.incomeKind
        : undefined

    return {
      ...withGroup,
      paymentMethod: (t.paymentMethod === 'credit' ? 'credit' : 'debit') as Transaction['paymentMethod'],
      ...(dueDate ? { dueDate } : {}),
      ...(incomeKind ? { incomeKind } : {}),
      ...(installment ? { installment } : {}),
    }
  })

  const investments: Investment[] = Array.isArray(state.investments)
    ? state.investments.map((item) => {
        const raw = item as Partial<Investment>
        const invested = Number.isFinite(raw.invested) ? Math.max(0, raw.invested as number) : 0
        const current = Number.isFinite(raw.current) ? Math.max(0, raw.current as number) : 0
        const date =
          typeof raw.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.date)
            ? raw.date
            : new Date().toISOString().slice(0, 10)
        return {
          id: typeof raw.id === 'string' && raw.id ? raw.id : uid(),
          name:
            typeof raw.name === 'string' && raw.name.trim()
              ? raw.name.trim().slice(0, 80)
              : 'Investimento',
          type: normalizeInvestmentType(raw.type),
          institution:
            typeof raw.institution === 'string' && raw.institution.trim()
              ? raw.institution.trim().slice(0, 80)
              : undefined,
          invested,
          current,
          date,
          notes:
            typeof raw.notes === 'string' && raw.notes.trim()
              ? raw.notes.trim().slice(0, 500)
              : undefined,
          createdAt:
            typeof raw.createdAt === 'string' ? raw.createdAt : new Date().toISOString(),
        }
      })
    : []

  const payments: Record<string, boolean> = {}
  if (state.payments && typeof state.payments === 'object') {
    for (const [key, paid] of Object.entries(state.payments)) {
      if (typeof paid === 'boolean') payments[key] = paid
    }
  }
  const transactionIds = new Set(transactions.map((t) => t.id))
  for (const key of Object.keys(payments)) {
    if (!transactionIds.has(key.split('@')[0])) delete payments[key]
  }

  return {
    version: 1,
    groups,
    transactions,
    payments,
    settings: {
      name: typeof state.settings?.name === 'string' ? state.settings.name : '',
      initialBalance: Number.isFinite(state.settings?.initialBalance)
        ? state.settings.initialBalance
        : 0,
    },
    theme: state.theme === 'dark' ? 'dark' : 'light',
    accent: isValidHex(state.accent) ? state.accent : DEFAULT_ACCENT,
    themePreset: isValidThemePreset(state.themePreset) ? state.themePreset : 'default',
    investments,
  }
}

interface StoreContextValue {
  status: AuthStatus
  user: SessionUser | null
  sync: SyncStatus
  bootError: string
  privacy: boolean
  state: AppState
  setPrivacy: (value: boolean) => void
  togglePrivacy: () => void
  retryBoot: () => void
  retrySave: () => void
  login: (email: string, password: string) => Promise<void>
  register: (name: string, email: string, password: string) => Promise<void>
  logout: () => Promise<void>
  addTransaction: (input: TransactionInput) => void
  addTransactions: (inputs: TransactionInput[]) => void
  updateTransaction: (id: string, patch: Partial<Omit<Transaction, 'id' | 'createdAt'>>) => void
  deleteTransaction: (id: string) => void
  deleteTransactions: (ids: string[]) => void
  setPaymentStatus: (keys: string[], paid: boolean) => void
  addGroup: (input: Omit<Group, 'id'>) => void
  updateGroup: (id: string, patch: Partial<Omit<Group, 'id'>>) => void
  deleteGroup: (id: string) => void
  addInvestment: (input: Omit<Investment, 'id' | 'createdAt'>) => void
  updateInvestment: (id: string, patch: Partial<Omit<Investment, 'id' | 'createdAt'>>) => void
  deleteInvestment: (id: string) => void
  updateSettings: (patch: Partial<Settings>) => void
  setTheme: (theme: Theme) => void
  setAccent: (accent: string) => void
  setThemePreset: (preset: string) => void
  importState: (value: unknown) => boolean
  resetDemo: () => void
  clearAll: () => void
}

const StoreContext = createContext<StoreContextValue | null>(null)

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AppState>(() => createEmptyState(readTheme()))
  const [status, setStatus] = useState<AuthStatus>('loading')
  const [user, setUser] = useState<SessionUser | null>(null)
  const [sync, setSync] = useState<SyncStatus>('idle')
  const [bootError, setBootError] = useState('')
  const [privacy, setPrivacyState] = useState<boolean>(() => {
    const value = readPrivacy()
    setMoneyHidden(value)
    return value
  })

  const latestStateRef = useRef(state)
  latestStateRef.current = state
  const lastSyncedRef = useRef<AppState | null>(null)

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', state.theme)
    document.documentElement.style.colorScheme = state.theme
    try {
      localStorage.setItem(THEME_KEY, state.theme)
      localStorage.setItem('fluxo.accent', state.accent)
      localStorage.setItem('fluxo.themePreset', state.themePreset ?? 'default')
    } catch {
      // localStorage indisponível
    }
    applyAccent(state.accent)
    applyThemePreset(state.themePreset, state.theme)
  }, [state.theme, state.accent, state.themePreset])

  useEffect(() => {
    try {
      localStorage.setItem(PRIVACY_KEY, privacy ? '1' : '0')
    } catch {
      // localStorage indisponível
    }
  }, [privacy])

  // Espelha o modo privacidade no formatador antes de renderizar os filhos,
  // para que os valores sejam mascarados já no primeiro render após a troca.
  setMoneyHidden(privacy)

  const setPrivacy = useCallback((value: boolean) => setPrivacyState(value), [])
  const togglePrivacy = useCallback(() => setPrivacyState((value) => !value), [])

  const applyLoaded = useCallback((incoming: AppState) => {
    // O tema claro/escuro é uma preferência do dispositivo; a cor de destaque
    // e o preset ficam na conta para acompanhar o usuário entre dispositivos.
    const loaded = normalizeState({ ...incoming, theme: readTheme() })
    lastSyncedRef.current = loaded
    setState(loaded)
    setStatus('ready')
    setSync('saved')
  }, [])

  const boot = useCallback(async () => {
    setStatus('loading')
    setBootError('')
    try {
      const { user: currentUser } = await api.me()
      const { state: currentState } = await api.getState()
      setUser(currentUser)
      applyLoaded(currentState)
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        setStatus('anonymous')
        return
      }
      setBootError(error instanceof Error ? error.message : 'Não foi possível carregar seus dados.')
      setStatus('error')
    }
  }, [applyLoaded])

  useEffect(() => {
    void boot()
  }, [boot])

  // Sincroniza alterações com o servidor (com agrupamento de edições próximas).
  useEffect(() => {
    if (status !== 'ready') return
    if (lastSyncedRef.current === state) return

    setSync('saving')
    const payload = state
    const timer = setTimeout(() => {
      api
        .saveState(payload)
        .then(() => {
          lastSyncedRef.current = payload
          if (latestStateRef.current === payload) setSync('saved')
        })
        .catch((error: unknown) => {
          if (error instanceof ApiError && error.status === 401) {
            setUser(null)
            setStatus('anonymous')
            setSync('idle')
          } else if (latestStateRef.current === payload) {
            setSync('error')
          }
        })
    }, 450)

    return () => clearTimeout(timer)
  }, [state, status])

  // Garante que a última edição seja enviada ao sair/ocultar a aba.
  useEffect(() => {
    if (status !== 'ready') return
    const flush = () => {
      const payload = latestStateRef.current
      if (payload === lastSyncedRef.current) return
      try {
        lastSyncedRef.current = payload
        void fetch('/api/state', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ state: payload }),
          keepalive: true,
          credentials: 'same-origin',
        })
      } catch {
        // sem tempo hábil para enviar
      }
    }
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flush()
    }
    window.addEventListener('pagehide', flush)
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      window.removeEventListener('pagehide', flush)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [status])

  const login = useCallback(
    async (email: string, password: string) => {
      const { user: currentUser } = await api.login(email, password)
      const { state: currentState } = await api.getState()
      setUser(currentUser)
      applyLoaded(currentState)
    },
    [applyLoaded],
  )

  const register = useCallback(
    async (name: string, email: string, password: string) => {
      const { user: currentUser } = await api.register(name, email, password)
      const { state: currentState } = await api.getState()
      setUser(currentUser)
      applyLoaded(currentState)
    },
    [applyLoaded],
  )

  const logout = useCallback(async () => {
    try {
      await api.logout()
    } catch {
      // encerra localmente mesmo se o servidor falhar
    }
    lastSyncedRef.current = null
    setUser(null)
    setState(createEmptyState(readTheme()))
    setStatus('anonymous')
    setSync('idle')
  }, [])

  const retrySave = useCallback(() => {
    if (status !== 'ready') return
    setSync('saving')
    const payload = latestStateRef.current
    api
      .saveState(payload)
      .then(() => {
        lastSyncedRef.current = payload
        if (latestStateRef.current === payload) setSync('saved')
      })
      .catch(() => setSync('error'))
  }, [status])

  const addTransaction = useCallback((input: TransactionInput) => {
    const { paid, ...transaction } = {
      ...input,
      id: uid(),
      createdAt: new Date().toISOString(),
    }
    setState((s) => ({
      ...s,
      transactions: [...s.transactions, transaction],
      payments: { ...s.payments, [transaction.id]: paid ?? true },
    }))
  }, [])

  const addTransactions = useCallback((inputs: TransactionInput[]) => {
    if (!inputs.length) return
    const created = inputs.map((input) => {
      const { paid, ...transaction } = {
        ...input,
        id: uid(),
        createdAt: new Date().toISOString(),
      }
      return { transaction, paid: paid ?? true }
    })
    setState((s) => ({
      ...s,
      transactions: [...s.transactions, ...created.map((item) => item.transaction)],
      payments: {
        ...s.payments,
        ...Object.fromEntries(created.map((item) => [item.transaction.id, item.paid])),
      },
    }))
  }, [])

  const updateTransaction = useCallback(
    (id: string, patch: Partial<Omit<Transaction, 'id' | 'createdAt'>>) => {
      setState((s) => {
        const transactions = s.transactions.map((t) => (t.id === id ? { ...t, ...patch } : t))
        // Ao deixar de ser mensal, as situações por mês ficam órfãs.
        if (patch.recurrence === 'once') {
          const payments = { ...s.payments }
          for (const key of Object.keys(payments)) {
            if (key.startsWith(`${id}@`)) delete payments[key]
          }
          return { ...s, transactions, payments }
        }
        return { ...s, transactions }
      })
    },
    [],
  )

  /**
   * Excluir uma parcela remove também as parcelas seguintes do mesmo plano.
   * Assim o comportamento é o mesmo na lista, no formulário e em lote.
   */
  const expandInstallments = (transactions: Transaction[], ids: Iterable<string>) => {
    const targets = new Set(ids)
    for (const tx of transactions) {
      if (!tx.installment || !targets.has(tx.id)) continue
      for (const other of transactions) {
        if (
          other.installment?.id === tx.installment.id &&
          other.installment.number >= tx.installment.number
        ) {
          targets.add(other.id)
        }
      }
    }
    return targets
  }

  const deleteTransaction = useCallback((id: string) => {
    setState((s) => {
      const targets = expandInstallments(s.transactions, [id])
      const payments = { ...s.payments }
      for (const key of Object.keys(payments)) {
        if (targets.has(key.split('@')[0])) delete payments[key]
      }
      return {
        ...s,
        transactions: s.transactions.filter((t) => !targets.has(t.id)),
        payments,
      }
    })
  }, [])

  const deleteTransactions = useCallback((ids: string[]) => {
    if (!ids.length) return
    setState((s) => {
      const targets = expandInstallments(s.transactions, ids)
      const payments = { ...s.payments }
      for (const key of Object.keys(payments)) {
        if (targets.has(key.split('@')[0])) delete payments[key]
      }
      return {
        ...s,
        transactions: s.transactions.filter((t) => !targets.has(t.id)),
        payments,
      }
    })
  }, [])

  const setPaymentStatus = useCallback((keys: string[], paid: boolean) => {
    if (!keys.length) return
    setState((s) => {
      const payments = { ...s.payments }
      for (const key of keys) payments[key] = paid
      return { ...s, payments }
    })
  }, [])

  const addGroup = useCallback((input: Omit<Group, 'id'>) => {
    setState((s) => ({ ...s, groups: [...s.groups, { ...input, id: uid() }] }))
  }, [])

  const updateGroup = useCallback((id: string, patch: Partial<Omit<Group, 'id'>>) => {
    setState((s) => ({
      ...s,
      groups: s.groups.map((g) => (g.id === id ? { ...g, ...patch } : g)),
    }))
  }, [])

  const deleteGroup = useCallback((id: string) => {
    setState((s) => {
      const target = s.groups.find((g) => g.id === id)
      if (!target) return s
      let groups = s.groups.filter((g) => g.id !== id)
      const used = s.transactions.some((t) => t.groupId === id)
      let transactions = s.transactions

      if (used) {
        let fallback =
          groups.find((g) => g.type === target.type && g.name.toLowerCase() === 'outros') ??
          groups.find((g) => g.type === target.type)
        if (!fallback) {
          fallback = {
            id: uid(),
            name: 'Outros',
            type: target.type,
            color: '#64748b',
            emoji: '📦',
            budget: 0,
          }
          groups = [...groups, fallback]
        }
        transactions = s.transactions.map((t) =>
          t.groupId === id ? { ...t, groupId: fallback.id } : t,
        )
      }

      return { ...s, groups, transactions }
    })
  }, [])

  const addInvestment = useCallback((input: Omit<Investment, 'id' | 'createdAt'>) => {
    setState((s) => ({
      ...s,
      investments: [
        ...s.investments,
        { ...input, id: uid(), createdAt: new Date().toISOString() },
      ],
    }))
  }, [])

  const updateInvestment = useCallback(
    (id: string, patch: Partial<Omit<Investment, 'id' | 'createdAt'>>) => {
      setState((s) => ({
        ...s,
        investments: s.investments.map((item) => (item.id === id ? { ...item, ...patch } : item)),
      }))
    },
    [],
  )

  const deleteInvestment = useCallback((id: string) => {
    setState((s) => ({ ...s, investments: s.investments.filter((item) => item.id !== id) }))
  }, [])

  const updateSettings = useCallback((patch: Partial<Settings>) => {
    setState((s) => ({ ...s, settings: { ...s.settings, ...patch } }))
  }, [])

  const setTheme = useCallback((theme: Theme) => {
    setState((s) => ({ ...s, theme }))
  }, [])

  const setAccent = useCallback((accent: string) => {
    if (!isValidHex(accent)) return
    setState((s) => ({ ...s, accent }))
  }, [])

  const setThemePreset = useCallback((preset: string) => {
    if (!isValidThemePreset(preset)) return
    setState((s) => ({ ...s, themePreset: preset }))
  }, [])

  const importState = useCallback((value: unknown): boolean => {
    if (!isValidState(value)) return false
    setState((s) => normalizeState({ ...value, theme: value.theme === 'dark' ? 'dark' : s.theme }))
    return true
  }, [])

  const resetDemo = useCallback(() => {
    setState((s) => {
      const seeded = createSeedState(s.theme)
      return {
        ...seeded,
        settings: {
          ...seeded.settings,
          name: s.settings.name.trim() || seeded.settings.name,
        },
        // A aparência é uma preferência do usuário: não some ao trocar os dados.
        accent: s.accent,
        themePreset: s.themePreset ?? 'default',
      }
    })
  }, [])

  const clearAll = useCallback(() => {
    setState((s) => {
      const empty = createEmptyState(s.theme)
      return {
        ...empty,
        settings: { ...empty.settings, name: s.settings.name },
        accent: s.accent,
        themePreset: s.themePreset ?? 'default',
      }
    })
  }, [])

  const value = useMemo<StoreContextValue>(
    () => ({
      status,
      user,
      sync,
      bootError,
      privacy,
      state,
      setPrivacy,
      togglePrivacy,
      retryBoot: () => void boot(),
      retrySave,
      login,
      register,
      logout,
      addTransaction,
      addTransactions,
      updateTransaction,
      deleteTransaction,
      deleteTransactions,
      setPaymentStatus,
      addGroup,
      updateGroup,
      deleteGroup,
      addInvestment,
      updateInvestment,
      deleteInvestment,
      updateSettings,
      setTheme,
      setAccent,
      setThemePreset,
      importState,
      resetDemo,
      clearAll,
    }),
    [
      status,
      user,
      sync,
      bootError,
      privacy,
      state,
      setPrivacy,
      togglePrivacy,
      boot,
      retrySave,
      login,
      register,
      logout,
      addTransaction,
      addTransactions,
      updateTransaction,
      deleteTransaction,
      deleteTransactions,
      setPaymentStatus,
      addGroup,
      updateGroup,
      deleteGroup,
      addInvestment,
      updateInvestment,
      deleteInvestment,
      updateSettings,
      setTheme,
      setAccent,
      setThemePreset,
      importState,
      resetDemo,
      clearAll,
    ],
  )

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}

export function useStore(): StoreContextValue {
  const context = useContext(StoreContext)
  if (!context) throw new Error('useStore deve ser usado dentro de StoreProvider')
  return context
}
