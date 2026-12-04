import { useEffect, useState, type ReactNode } from 'react'
import type { Route } from '../types'
import { useStore } from '../store'
import { useToast } from './feedback'
import { balanceOn } from '../lib/analytics'
import { formatMoney } from '../lib/money'
import { todayISO } from '../lib/date'
import { Button, MonthSwitcher } from './ui'
import { Icon, type IconName } from './Icon'

interface NavItem {
  route: Route
  label: string
  icon: IconName
}

const NAV_ITEMS: NavItem[] = [
  { route: 'dashboard', label: 'Dashboard', icon: 'dashboard' },
  { route: 'lancamentos', label: 'Lançamentos', icon: 'list' },
  { route: 'investimentos', label: 'Investimentos', icon: 'investments' },
  { route: 'grupos', label: 'Grupos de gastos', icon: 'folder' },
  { route: 'previsao', label: 'Previsão financeira', icon: 'trend' },
  { route: 'assistente', label: 'Assistente', icon: 'sparkles' },
  { route: 'configuracoes', label: 'Configurações', icon: 'settings' },
]

const PAGE_META: Record<Route, { title: string; subtitle: string; showMonth: boolean }> = {
  dashboard: {
    title: 'Dashboard',
    subtitle: 'Acompanhe a saúde das suas finanças em um só lugar.',
    showMonth: true,
  },
  lancamentos: {
    title: 'Lançamentos',
    subtitle: 'Registre, filtre e organize suas receitas e despesas.',
    showMonth: true,
  },
  investimentos: {
    title: 'Investimentos',
    subtitle: 'Acompanhe sua carteira e simule seus próximos passos.',
    showMonth: false,
  },
  grupos: {
    title: 'Grupos de gastos',
    subtitle: 'Categorias, ícones e orçamentos mensais.',
    showMonth: false,
  },
  previsao: {
    title: 'Previsão financeira',
    subtitle: 'Projete seu saldo com base nos seus hábitos e cenários.',
    showMonth: false,
  },
  assistente: {
    title: 'Assistente',
    subtitle: 'Converse sobre suas finanças e receba dicas práticas.',
    showMonth: false,
  },
  configuracoes: {
    title: 'Configurações',
    subtitle: 'Preferências, backup e gestão dos seus dados.',
    showMonth: false,
  },
}

interface LayoutProps {
  route: Route
  onNavigate: (route: Route) => void
  month: string
  onMonthChange: (month: string) => void
  onNewTransaction: () => void
  children: ReactNode
}

export function Layout({
  route,
  onNavigate,
  month,
  onMonthChange,
  onNewTransaction,
  children,
}: LayoutProps) {
  const { state, setTheme, user, sync, retrySave, logout, privacy, togglePrivacy } = useStore()
  const toast = useToast()
  const [menuOpen, setMenuOpen] = useState(false)
  const meta = PAGE_META[route]
  const balance = balanceOn(state.transactions, state.settings.initialBalance, todayISO())
  const firstName = state.settings.name.trim().split(' ')[0]
  const initials = (user?.name ?? '')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')

  const handleLogout = async () => {
    await logout()
    toast('Você saiu da sua conta.', 'info')
  }

  useEffect(() => {
    setMenuOpen(false)
    window.scrollTo({ top: 0, behavior: 'auto' })
  }, [route])

  return (
    <div className="app">
      <aside className={`sidebar ${menuOpen ? 'open' : ''}`} aria-label="Menu principal">
        <div className="sidebar-inner">
          <button type="button" className="brand" onClick={() => onNavigate('dashboard')}>
            <span className="brand-mark">
              <Icon name="trend" size={20} strokeWidth={2.2} />
            </span>
            <span className="brand-text">
              <strong>Fluxo</strong>
              <small>finanças pessoais</small>
            </span>
          </button>

          <nav className="nav">
            <p className="nav-label">Menu</p>
            {NAV_ITEMS.map((item) => (
              <button
                key={item.route}
                type="button"
                className={`nav-item ${route === item.route ? 'active' : ''}`}
                onClick={() => onNavigate(item.route)}
                aria-current={route === item.route ? 'page' : undefined}
              >
                <span className="nav-icon">
                  <Icon name={item.icon} size={18} />
                </span>
                <span>{item.label}</span>
              </button>
            ))}
          </nav>

          <div className="sidebar-spacer" />

          <div className="sidebar-card">
            <div className="sidebar-card-top">
              <span>Saldo em conta</span>
              <span className="sidebar-card-icon">
                <Icon name="wallet" size={15} />
              </span>
            </div>
            <strong className={balance < 0 ? 'negative' : ''}>{formatMoney(balance)}</strong>
            <p>
              {firstName ? `${firstName}, ` : ''}seu saldo considerando todos os lançamentos até hoje.
            </p>
            <button type="button" onClick={() => onNavigate('previsao')}>
              Ver previsão
              <Icon name="arrowRight" size={14} />
            </button>
          </div>

          <div className="sidebar-footer">
            <div className="user-card">
              <span className="user-avatar">{privacy ? '••' : initials || 'F'}</span>
              <div className="user-info">
                <strong>{privacy ? '••••••••' : user?.name ?? 'Sua conta'}</strong>
                <span>{privacy ? '••••••••••••' : user?.email}</span>
              </div>
              <button
                type="button"
                className="user-logout"
                onClick={handleLogout}
                aria-label="Sair da conta"
                title="Sair da conta"
              >
                <Icon name="logout" size={16} />
              </button>
            </div>

            <button
              type="button"
              className="theme-toggle"
              onClick={() => setTheme(state.theme === 'dark' ? 'light' : 'dark')}
            >
              <Icon name={state.theme === 'dark' ? 'sun' : 'moon'} size={16} />
              <span>{state.theme === 'dark' ? 'Tema claro' : 'Tema escuro'}</span>
            </button>

            {sync === 'error' ? (
              <button type="button" className="sidebar-note sync-note sync-error" onClick={retrySave}>
                <Icon name="alert" size={12} />
                Falha ao salvar — tentar novamente
              </button>
            ) : (
              <p className={`sidebar-note sync-note ${sync === 'saving' ? 'sync-saving' : ''}`}>
                <Icon name={sync === 'saving' ? 'refresh' : 'check'} size={12} />
                {sync === 'saving' ? 'Salvando alterações…' : 'Tudo salvo na sua conta'}
              </p>
            )}
          </div>
        </div>
      </aside>

      {menuOpen && (
        <button
          type="button"
          className="sidebar-backdrop"
          aria-label="Fechar menu"
          onClick={() => setMenuOpen(false)}
        />
      )}

      <div className="main">
        <header className="topbar">
          <button
            type="button"
            className="mobile-menu-btn"
            aria-label="Abrir menu"
            onClick={() => setMenuOpen(true)}
          >
            <Icon name="menu" size={20} />
          </button>

          <div className="topbar-titles">
            <h1>{meta.title}</h1>
            <p>{meta.subtitle}</p>
          </div>

          <div className="topbar-actions">
            <button
              type="button"
              className={`topbar-icon ${privacy ? 'active' : ''}`}
              onClick={togglePrivacy}
              aria-pressed={privacy}
              title={privacy ? 'Mostrar valores' : 'Ocultar valores'}
              aria-label={privacy ? 'Mostrar valores' : 'Ocultar valores'}
            >
              <Icon name={privacy ? 'eyeOff' : 'eye'} size={18} />
            </button>
            {meta.showMonth && <MonthSwitcher month={month} onChange={onMonthChange} />}
            <Button variant="primary" icon="plus" onClick={onNewTransaction}>
              Novo lançamento
            </Button>
          </div>
        </header>

        <main className="page">{children}</main>
      </div>
    </div>
  )
}
