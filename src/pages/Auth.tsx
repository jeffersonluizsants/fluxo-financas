import { useState, type FormEvent } from 'react'
import { useStore } from '../store'
import { useToast } from '../components/feedback'
import { Button, Field, Input } from '../components/ui'
import { Icon } from '../components/Icon'

type Mode = 'login' | 'register'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

export function AuthScreen() {
  const { login, register, state, setTheme } = useStore()
  const toast = useToast()

  const [mode, setMode] = useState<Mode>('login')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const switchMode = () => {
    setMode((current) => (current === 'login' ? 'register' : 'login'))
    setError('')
  }

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setError('')

    if (mode === 'register' && name.trim().length < 2) {
      setError('Informe seu nome.')
      return
    }
    if (!EMAIL_RE.test(email.trim())) {
      setError('Informe um e-mail válido.')
      return
    }
    if (password.length < 8) {
      setError('A senha precisa ter ao menos 8 caracteres.')
      return
    }

    setLoading(true)
    try {
      if (mode === 'login') {
        await login(email.trim(), password)
        toast('Bem-vindo de volta!')
      } else {
        await register(name.trim(), email.trim(), password)
        toast('Conta criada com sucesso!')
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Não foi possível continuar.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="auth">
      <aside className="auth-aside">
        <div className="auth-aside-inner">
          <div className="auth-brand">
            <span className="brand-mark brand-mark-large">
              <Icon name="trend" size={22} strokeWidth={2.2} />
            </span>
            <span className="brand-text">
              <strong>Fluxo</strong>
              <small>finanças pessoais</small>
            </span>
          </div>

          <h1>
            Suas finanças,
            <br />
            no controle.
          </h1>
          <p className="auth-lead">
            Registre receitas e despesas, separe o essencial do supérfluo e veja para onde o seu
            dinheiro está indo — com previsão de saldo para os próximos meses.
          </p>

          <ul className="auth-benefits">
            <li>
              <Icon name="check" size={15} />
              Dashboard com prioridades, grupos e orçamentos
            </li>
            <li>
              <Icon name="check" size={15} />
              Previsão de saldo com cenários de corte e inflação
            </li>
            <li>
              <Icon name="check" size={15} />
              Seus dados sincronizados e protegidos na sua conta
            </li>
          </ul>

          <p className="auth-aside-foot">
            <Icon name="shield" size={14} />
            Acesso pessoal · seus dados são privados
          </p>
        </div>
        <div className="auth-aside-glow" aria-hidden="true" />
      </aside>

      <main className="auth-main">
        <button
          type="button"
          className="auth-theme"
          onClick={() => setTheme(state.theme === 'dark' ? 'light' : 'dark')}
          aria-label={state.theme === 'dark' ? 'Usar tema claro' : 'Usar tema escuro'}
        >
          <Icon name={state.theme === 'dark' ? 'sun' : 'moon'} size={17} />
          <span>{state.theme === 'dark' ? 'Tema claro' : 'Tema escuro'}</span>
        </button>

        <div className="auth-card">
          <div className="auth-card-head">
            <span className="auth-mark">
              <Icon name="trend" size={19} strokeWidth={2.2} />
            </span>
            <h2>{mode === 'login' ? 'Entrar na sua conta' : 'Criar sua conta'}</h2>
            <p>
              {mode === 'login'
                ? 'Continue de onde parou acessando seus lançamentos.'
                : 'Leva menos de um minuto e já vem com grupos prontos.'}
            </p>
          </div>

          <form className="form" onSubmit={handleSubmit} noValidate>
            {mode === 'register' && (
              <Field label="Seu nome" htmlFor="auth-name">
                <Input
                  id="auth-name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="Como podemos te chamar?"
                  autoComplete="name"
                  maxLength={60}
                  autoFocus
                />
              </Field>
            )}

            <Field label="E-mail" htmlFor="auth-email">
              <Input
                id="auth-email"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="voce@email.com"
                autoComplete="email"
                inputMode="email"
                autoFocus={mode === 'login'}
              />
            </Field>

            <Field
              label="Senha"
              htmlFor="auth-password"
              hint={mode === 'register' ? 'Use pelo menos 8 caracteres.' : undefined}
            >
              <div className="password-field">
                <Input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder={mode === 'register' ? 'Crie uma senha' : 'Sua senha'}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                />
                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowPassword((current) => !current)}
                  aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                >
                  {showPassword ? 'Ocultar' : 'Mostrar'}
                </button>
              </div>
            </Field>

            {error && (
              <p className="auth-error" role="alert">
                <Icon name="alert" size={14} />
                {error}
              </p>
            )}

            <Button
              variant="primary"
              type="submit"
              className="auth-submit"
              icon={loading ? undefined : 'arrowRight'}
              disabled={loading}
            >
              {loading ? 'Aguarde…' : mode === 'login' ? 'Entrar' : 'Criar conta'}
            </Button>
          </form>

          <p className="auth-switch">
            {mode === 'login' ? 'Ainda não tem conta?' : 'Já tem uma conta?'}{' '}
            <button type="button" className="link-btn" onClick={switchMode}>
              {mode === 'login' ? 'Criar agora' : 'Entrar'}
            </button>
          </p>

          <p className="auth-note">
            <Icon name="shield" size={13} />
            Seus dados ficam salvos na sua conta, sincronizados entre dispositivos.
          </p>
        </div>
      </main>
    </div>
  )
}
