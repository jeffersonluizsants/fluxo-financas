import { useEffect, useRef, useState } from 'react'
import type { Route, Transaction } from './types'
import { isValidState, STORAGE_KEY, StoreProvider, useStore } from './store'
import { ConfirmProvider, ToastProvider, useConfirm, useToast } from './components/feedback'
import { Layout } from './components/Layout'
import { TransactionForm } from './components/TransactionForm'
import { Button } from './components/ui'
import { Icon } from './components/Icon'
import { AuthScreen } from './pages/Auth'
import { Dashboard } from './pages/Dashboard'
import { Transactions } from './pages/Transactions'
import { Investments } from './pages/Investments'
import { Groups } from './pages/Groups'
import { Forecast } from './pages/Forecast'
import { Assistant } from './pages/Assistant'
import { Settings } from './pages/Settings'
import { currentMonth, dateInMonth, todayISO } from './lib/date'

const ROUTES: Route[] = [
  'dashboard',
  'lancamentos',
  'investimentos',
  'grupos',
  'previsao',
  'assistente',
  'configuracoes',
]

function routeFromHash(): Route {
  const raw = window.location.hash.replace(/^#\/?/, '')
  return ROUTES.includes(raw as Route) ? (raw as Route) : 'dashboard'
}

function useHashRoute() {
  const [route, setRoute] = useState<Route>(routeFromHash)

  useEffect(() => {
    const onHashChange = () => setRoute(routeFromHash())
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  const navigate = (next: Route) => {
    if (routeFromHash() === next) setRoute(next)
    else window.location.hash = `#/${next}`
  }

  return { route, navigate }
}

function Shell() {
  const { route, navigate } = useHashRoute()
  const [month, setMonth] = useState(currentMonth)
  const [form, setForm] = useState<{ transaction?: Transaction; paymentKey?: string } | null>(null)

  const defaultDate = month === currentMonth() ? todayISO() : dateInMonth(month, 1)

  return (
    <>
      <Layout
        route={route}
        onNavigate={navigate}
        month={month}
        onMonthChange={setMonth}
        onNewTransaction={() => setForm({})}
      >
        {route === 'dashboard' && (
          <Dashboard
            month={month}
            onNavigate={navigate}
            onNewTransaction={() => setForm({})}
            onEditTransaction={(transaction, paymentKey) => setForm({ transaction, paymentKey })}
          />
        )}
        {route === 'lancamentos' && (
          <Transactions
            month={month}
            onNewTransaction={() => setForm({})}
            onEditTransaction={(transaction, paymentKey) => setForm({ transaction, paymentKey })}
          />
        )}
        {route === 'investimentos' && <Investments />}
        {route === 'grupos' && <Groups />}
        {route === 'previsao' && <Forecast onNavigate={navigate} />}
        {route === 'assistente' && <Assistant />}
        {route === 'configuracoes' && <Settings />}
      </Layout>

      {form && (
        <TransactionForm
          key={`${form.transaction?.id ?? 'new'}:${form.paymentKey ?? ''}`}
          transaction={form.transaction}
          paymentKey={form.paymentKey}
          defaultDate={defaultDate}
          onClose={() => setForm(null)}
        />
      )}
    </>
  )
}

/**
 * Na primeira entrada de uma conta neste navegador, oferece copiar os dados
 * que ficaram salvos no localStorage da versão anterior do app.
 */
function useBrowserImport() {
  const { user, state, importState } = useStore()
  const confirm = useConfirm()
  const toast = useToast()
  const checked = useRef(false)

  useEffect(() => {
    if (!user || checked.current) return
    checked.current = true

    const flagKey = `fluxo.imported.${user.id}`
    try {
      if (localStorage.getItem(flagKey)) return
      const raw = localStorage.getItem(STORAGE_KEY)
      if (!raw) return
      const parsed: unknown = JSON.parse(raw)
      if (!isValidState(parsed) || parsed.transactions.length === 0) return

      if (state.transactions.length > 0) {
        localStorage.setItem(flagKey, '1')
        return
      }

      void (async () => {
        const ok = await confirm({
          title: 'Importar dados deste navegador?',
          message: `Encontramos ${parsed.transactions.length} lançamentos e ${parsed.groups.length} grupos salvos neste navegador. Deseja copiá-los para a sua conta?`,
          confirmLabel: 'Importar',
        })
        localStorage.setItem(flagKey, '1')
        if (ok) {
          importState(parsed)
          toast('Dados importados para a sua conta.')
        }
      })()
    } catch {
      // Dados locais inválidos: ignora a importação.
    }
  }, [user, state.transactions.length, confirm, importState, toast])
}

function AuthenticatedApp() {
  useBrowserImport()
  return <Shell />
}

function Splash() {
  return (
    <div className="boot-screen">
      <div className="boot-inner">
        <span className="brand-mark brand-mark-large">
          <Icon name="trend" size={22} strokeWidth={2.2} />
        </span>
        <p>Carregando suas finanças…</p>
        <span className="boot-bar" aria-hidden="true">
          <i />
        </span>
      </div>
    </div>
  )
}

function BootError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="boot-screen">
      <div className="boot-card">
        <span className="boot-icon">
          <Icon name="alert" size={24} />
        </span>
        <h1>Não foi possível carregar</h1>
        <p>{message || 'Verifique sua conexão com o servidor e tente novamente.'}</p>
        <Button variant="primary" icon="refresh" onClick={onRetry}>
          Tentar novamente
        </Button>
      </div>
    </div>
  )
}

function Root() {
  const { status, user, bootError, retryBoot } = useStore()

  if (status === 'loading') return <Splash />
  if (status === 'error') return <BootError message={bootError} onRetry={retryBoot} />
  if (status === 'anonymous' || !user) return <AuthScreen />

  return <AuthenticatedApp key={user.id} />
}

export default function App() {
  return (
    <StoreProvider>
      <ToastProvider>
        <ConfirmProvider>
          <Root />
        </ConfirmProvider>
      </ToastProvider>
    </StoreProvider>
  )
}
