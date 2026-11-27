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
import type { AppState, Group, Settings, Theme, Transaction } from './types'
import { createEmptyState, createSeedState } from './lib/seed'
import { setMoneyHidden } from './lib/money'
import { ApiError, api, type SessionUser } from './lib/api'

export const STORAGE_KEY = 'fluxo.state.v1'
export const THEME_KEY = 'fluxo.theme'
export const PRIVACY_KEY = 'fluxo.privacy'

export type AuthStatus = 'loading' | 'anonymous' | 'ready' | 'error'
export type SyncStatus = 'idle' | 'saving' | 'saved' | 'error'

function uid(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID()
  return `id-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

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
  const settings = v.settings as Record<string, unknown>
  if (typeof settings.initialBalance !== 'number' || !Number.isFinite(settings.initialBalance)) {
    return false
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

  return v.transactions.every((item) => {
    if (!item || typeof item !== 'object') return false
    const t = item as Record<string, unknown>
    return (
      typeof t.id === 'string' &&
      typeof t.description === 'string' &&
      typeof t.amount === 'number' &&
      Number.isFinite(t.amount) &&
      typeof t.date === 'string' &&
      /^\d{4}-\d{2}-\d{2}$/.test(t.date) &&
      (t.type === 'income' || t.type === 'expense') &&
      typeof t.groupId === 'string' &&
      (t.priority === 'priority' || t.priority === 'non_priority') &&
      (t.recurrence === 'once' || t.recurrence === 'monthly')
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
    if (groupIds.has(t.groupId)) return t
    const fallback = groups.find((g) => g.type === t.type) ?? groups[0]
    return { ...t, groupId: fallback.id }
  })

  return {
    version: 1,
    groups,
    transactions,
    settings: {
      name: typeof state.settings?.name === 'string' ? state.settings.name : '',
      initialBalance: Number.isFinite(state.settings?.initialBalance)
        ? state.settings.initialBalance
        : 0,
    },
    theme: state.theme === 'dark' ? 'dark' : 'light',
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
  addTransaction: (input: Omit<Transaction, 'id' | 'createdAt'>) => void
  updateTransaction: (id: string, patch: Partial<Omit<Transaction, 'id' | 'createdAt'>>) => void
  deleteTransaction: (id: string) => void
  addGroup: (input: Omit<Group, 'id'>) => void
  updateGroup: (id: string, patch: Partial<Omit<Group, 'id'>>) => void
  deleteGroup: (id: string) => void
  updateSettings: (patch: Partial<Settings>) => void
  setTheme: (theme: Theme) => void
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
    } catch {
      // localStorage indisponível
    }
  }, [state.theme])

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

  const addTransaction = useCallback((input: Omit<Transaction, 'id' | 'createdAt'>) => {
    setState((s) => ({
      ...s,
      transactions: [
        ...s.transactions,
        { ...input, id: uid(), createdAt: new Date().toISOString() },
      ],
    }))
  }, [])

  const updateTransaction = useCallback(
    (id: string, patch: Partial<Omit<Transaction, 'id' | 'createdAt'>>) => {
      setState((s) => ({
        ...s,
        transactions: s.transactions.map((t) => (t.id === id ? { ...t, ...patch } : t)),
      }))
    },
    [],
  )

  const deleteTransaction = useCallback((id: string) => {
    setState((s) => ({ ...s, transactions: s.transactions.filter((t) => t.id !== id) }))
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

  const updateSettings = useCallback((patch: Partial<Settings>) => {
    setState((s) => ({ ...s, settings: { ...s.settings, ...patch } }))
  }, [])

  const setTheme = useCallback((theme: Theme) => {
    setState((s) => ({ ...s, theme }))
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
      }
    })
  }, [])

  const clearAll = useCallback(() => {
    setState((s) => {
      const empty = createEmptyState(s.theme)
      return { ...empty, settings: { ...empty.settings, name: s.settings.name } }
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
      updateTransaction,
      deleteTransaction,
      addGroup,
      updateGroup,
      deleteGroup,
      updateSettings,
      setTheme,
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
      updateTransaction,
      deleteTransaction,
      addGroup,
      updateGroup,
      deleteGroup,
      updateSettings,
      setTheme,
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
