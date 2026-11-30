import { useEffect, useRef, useState, type FormEvent } from 'react'
import { isValidState, STORAGE_KEY, useStore } from '../store'
import { useConfirm, useToast } from '../components/feedback'
import { todayISO } from '../lib/date'
import { formatMoney, parseAmount, round2 } from '../lib/money'
import { Button, Card, CardHead, Field, Input } from '../components/ui'
import { Icon } from '../components/Icon'
import { themePresets } from '../lib/theme'

export function Settings() {
  const {
    state,
    user,
    privacy,
    setPrivacy,
    updateSettings,
    setTheme,
    setAccent,
    setThemePreset,
    importState,
    resetDemo,
    clearAll,
    logout,
  } = useStore()
  const confirm = useConfirm()
  const toast = useToast()
  const fileRef = useRef<HTMLInputElement>(null)
  const [localDismissed, setLocalDismissed] = useState(false)

  const [name, setName] = useState(state.settings.name)
  const [initialBalance, setInitialBalance] = useState(
    state.settings.initialBalance.toFixed(2).replace('.', ','),
  )
  const [error, setError] = useState('')

  useEffect(() => {
    setName(state.settings.name)
    setInitialBalance(state.settings.initialBalance.toFixed(2).replace('.', ','))
  }, [state.settings.name, state.settings.initialBalance])

  const monthlyCount = state.transactions.filter((tx) => tx.recurrence === 'monthly').length
  const storageKb = (new Blob([JSON.stringify(state)]).size / 1024).toFixed(1)

  const localBackup = (() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (!raw) return null
      const parsed: unknown = JSON.parse(raw)
      return isValidState(parsed) && parsed.transactions.length > 0 ? parsed : null
    } catch {
      return null
    }
  })()

  const handleLogout = async () => {
    await logout()
    toast('Você saiu da sua conta.', 'info')
  }

  const handleImportLocal = async () => {
    if (!localBackup) return
    const ok = await confirm({
      title: 'Importar dados deste navegador?',
      message: `Os dados atuais da sua conta serão substituídos por ${localBackup.transactions.length} lançamentos e ${localBackup.groups.length} grupos salvos neste navegador.`,
      confirmLabel: 'Importar',
    })
    if (!ok) return
    if (importState(localBackup)) {
      setLocalDismissed(true)
      toast('Dados do navegador importados.')
    } else {
      toast('Não foi possível importar os dados locais.', 'error')
    }
  }

  const handleSaveProfile = (event: FormEvent) => {
    event.preventDefault()
    const parsed = parseAmount(initialBalance)
    if (parsed === null || parsed < 0) {
      setError('Informe um saldo inicial válido.')
      return
    }
    setError('')
    updateSettings({ name: name.trim(), initialBalance: round2(parsed) })
    toast('Preferências salvas.')
  }

  const handleExport = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `fluxo-backup-${todayISO()}.json`
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
    toast('Backup exportado.')
  }

  const handleImport = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    try {
      const text = await file.text()
      const parsed: unknown = JSON.parse(text)
      if (!isValidState(parsed)) {
        toast('Arquivo inválido: não parece um backup do Fluxo.', 'error')
        return
      }
      const ok = await confirm({
        title: 'Importar backup?',
        message: `Isso substituirá seus dados atuais (${state.transactions.length} lançamentos e ${state.groups.length} grupos) pelo conteúdo do arquivo.`,
        confirmLabel: 'Importar',
      })
      if (!ok) return
      if (importState(parsed)) toast('Backup importado com sucesso.')
      else toast('Não foi possível importar o backup.', 'error')
    } catch {
      toast('Não foi possível ler o arquivo. Verifique se é um JSON válido.', 'error')
    }
  }

  const handleResetDemo = async () => {
    const ok = await confirm({
      title: 'Restaurar demonstração?',
      message:
        'Seus dados atuais serão substituídos pelos dados de exemplo. Exporte um backup antes se quiser mantê-los.',
      confirmLabel: 'Restaurar',
    })
    if (!ok) return
    resetDemo()
    toast('Dados de demonstração restaurados.')
  }

  const handleClear = async () => {
    const ok = await confirm({
      title: 'Limpar todos os dados?',
      message:
        'Todos os lançamentos, grupos e o saldo inicial serão apagados. Esta ação não pode ser desfeita.',
      confirmLabel: 'Apagar tudo',
      tone: 'danger',
    })
    if (!ok) return
    clearAll()
    toast('Dados apagados.', 'info')
  }

  return (
    <div className="settings-grid">
      <div className="settings-col">
        <Card>
          <CardHead
            title="Seu perfil"
            subtitle="Usado na saudação e no cálculo do saldo."
            icon="wallet"
          />
          <form className="form" onSubmit={handleSaveProfile} noValidate>
            <Field label="Como você quer ser chamado?" htmlFor="settings-name">
              <Input
                id="settings-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Seu primeiro nome"
                maxLength={40}
              />
            </Field>
            <Field
              label="Saldo inicial"
              htmlFor="settings-balance"
              error={error}
              hint="Valor disponível antes do primeiro lançamento registrado. É a base para o saldo em conta e a previsão."
            >
              <div className={`money-input ${error ? 'invalid' : ''}`}>
                <span>R$</span>
                <input
                  id="settings-balance"
                  value={initialBalance}
                  onChange={(event) => setInitialBalance(event.target.value)}
                  inputMode="decimal"
                  placeholder="0,00"
                  autoComplete="off"
                />
              </div>
            </Field>
            <div className="form-actions">
              <Button variant="primary" icon="check" type="submit">
                Salvar alterações
              </Button>
            </div>
          </form>
        </Card>

        <Card>
          <CardHead title="Aparência" subtitle="Escolha o tema da interface." icon="sun" />
          <div className="theme-options">
            <button
              type="button"
              className={`theme-option ${state.theme === 'light' ? 'active' : ''}`}
              onClick={() => setTheme('light')}
              aria-pressed={state.theme === 'light'}
            >
              <span className="theme-preview theme-preview-light">
                <i />
                <i />
                <i />
              </span>
              <span className="theme-option-text">
                <strong>Tema claro</strong>
                <small>Para ambientes iluminados</small>
              </span>
              {state.theme === 'light' && <Icon name="check" size={16} className="theme-check" />}
            </button>
            <button
              type="button"
              className={`theme-option ${state.theme === 'dark' ? 'active' : ''}`}
              onClick={() => setTheme('dark')}
              aria-pressed={state.theme === 'dark'}
            >
              <span className="theme-preview theme-preview-dark">
                <i />
                <i />
                <i />
              </span>
              <span className="theme-option-text">
                <strong>Tema escuro</strong>
                <small>Mais conforto à noite</small>
              </span>
              {state.theme === 'dark' && <Icon name="check" size={16} className="theme-check" />}
            </button>
            <div className="accent-picker">
              <span className="accent-picker-label">
                <strong>Cor de destaque</strong>
                <small>Escolha a cor principal do sistema.</small>
              </span>
              <div className="accent-picker-controls">
                <input
                  type="color"
                  value={state.accent}
                  onChange={(event) => setAccent(event.target.value)}
                  aria-label="Cor de destaque"
                />
                <code className="accent-picker-value">{state.accent}</code>
                <button
                  type="button"
                  className="link-btn"
                  onClick={() => setAccent('#0d9488')}
                >
                  Restaurar padrão
                </button>
              </div>
              <div className="accent-swatches">
                {['#0d9488', '#2563eb', '#7c3aed', '#db2777', '#ea580c', '#16a34a', '#0891b2', '#4f46e5'].map((color) => (
                  <button
                    key={color}
                    type="button"
                    className={`accent-swatch ${state.accent === color ? 'active' : ''}`}
                    style={{ background: color }}
                    onClick={() => setAccent(color)}
                    aria-label={`Cor ${color}`}
                  />
                ))}
              </div>
            </div>
            <div className="theme-presets">
              <span className="accent-picker-label">
                <strong>Tema de cores</strong>
                <small>Muda fundo, cards, textos e sidebar do sistema.</small>
              </span>
              <div className="accent-swatches">
                {themePresets().map((preset) => {
                  const palette = state.theme === 'dark' ? preset.dark : preset.light
                  const bg = palette['--bg'] ?? (state.theme === 'dark' ? '#070d17' : '#f4f6fa')
                  const side = palette['--sidebar-bg'] ?? (state.theme === 'dark' ? '#060b14' : '#0b1524')
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      className={`accent-swatch preset-swatch ${(state.themePreset ?? 'default') === preset.id ? 'active' : ''}`}
                      style={{ background: `linear-gradient(135deg, ${bg} 0 55%, ${side} 55% 100%)` }}
                      onClick={() => { setThemePreset(preset.id); setAccent(preset.accent) }}
                      aria-label={preset.name}
                      title={`${preset.name} — ${preset.description}`}
                    >
                      <span className="preset-swatch-dot" style={{ background: preset.accent }} />
                    </button>
                  )
                })}
              </div>
            </div>
            <button
              type="button"
              className={`theme-option privacy-option ${privacy ? 'active' : ''}`}
              onClick={() => setPrivacy(!privacy)}
              aria-pressed={privacy}
            >
              <span className="privacy-preview">
                <Icon name={privacy ? 'eyeOff' : 'eye'} size={18} />
              </span>
              <span className="theme-option-text">
                <strong>Ocultar valores</strong>
                <small>Esconde valores, nomes e e-mails</small>
              </span>
              {privacy && <Icon name="check" size={16} className="theme-check" />}
            </button>
          </div>
        </Card>
      </div>

      <div className="settings-col">
        <Card>
          <CardHead title="Seus dados" subtitle="Conta, backup e restauração." icon="shield" />

          <div className="data-summary">
            <div>
              <span>Lançamentos</span>
              <strong>{state.transactions.length}</strong>
              <small>{monthlyCount} fixos mensais</small>
            </div>
            <div>
              <span>Grupos</span>
              <strong>{state.groups.length}</strong>
              <small>{state.groups.filter((g) => g.type === 'expense').length} de despesas</small>
            </div>
            <div>
              <span>Armazenamento</span>
              <strong>{storageKb} KB</strong>
              <small>na sua conta</small>
            </div>
          </div>

          <div className="data-rows">
            <div className="data-row">
              <div>
                <strong>Sua conta</strong>
                <p>{privacy ? '••••••••••••' : user?.email}</p>
              </div>
              <Button variant="ghost" icon="logout" onClick={handleLogout}>
                Sair
              </Button>
            </div>

            <div className="data-row">
              <div>
                <strong>Exportar backup</strong>
                <p>Baixe um JSON com grupos, lançamentos e preferências.</p>
              </div>
              <Button variant="soft" icon="download" onClick={handleExport}>
                Exportar
              </Button>
            </div>

            <div className="data-row">
              <div>
                <strong>Importar backup</strong>
                <p>Restaure os dados de um arquivo exportado anteriormente.</p>
              </div>
              <input
                ref={fileRef}
                type="file"
                accept="application/json,.json"
                className="visually-hidden"
                onChange={handleImport}
              />
              <Button variant="soft" icon="upload" onClick={() => fileRef.current?.click()}>
                Importar
              </Button>
            </div>

            {localBackup && !localDismissed && (
              <div className="data-row">
                <div>
                  <strong>Dados deste navegador</strong>
                  <p>
                    {localBackup.transactions.length} lançamentos e {localBackup.groups.length}{' '}
                    grupos salvos na versão anterior do app.
                  </p>
                </div>
                <Button variant="ghost" icon="download" onClick={handleImportLocal}>
                  Importar
                </Button>
              </div>
            )}

            <div className="data-row">
              <div>
                <strong>Restaurar demonstração</strong>
                <p>Volte aos dados de exemplo para explorar o aplicativo.</p>
              </div>
              <Button variant="ghost" icon="refresh" onClick={handleResetDemo}>
                Restaurar
              </Button>
            </div>

            <div className="data-row data-row-danger">
              <div>
                <strong>Limpar todos os dados</strong>
                <p>Apaga lançamentos, grupos e saldo inicial da sua conta.</p>
              </div>
              <Button variant="danger" icon="trash" onClick={handleClear}>
                Limpar
              </Button>
            </div>
          </div>

          <div className="storage-note">
            <Icon name="shield" size={17} />
            <div>
              <strong>Sincronizado e privado</strong>
              <p>
                Seus dados ficam salvos na sua conta e são sincronizados entre os dispositivos em
                que você entrar. Exporte backups com regularidade por segurança.
              </p>
            </div>
          </div>
        </Card>

        <Card>
          <CardHead title="Sobre o Fluxo" subtitle="Controle financeiro pessoal" icon="sparkles" />
          <div className="about">
            <div className="about-brand">
              <span className="brand-mark brand-mark-large">
                <Icon name="trend" size={22} strokeWidth={2.2} />
              </span>
              <div>
                <strong>Fluxo</strong>
                <span>versão 1.0.0</span>
              </div>
            </div>
            <ul className="about-list">
              <li>
                <Icon name="check" size={14} />
                Dashboard com receitas, despesas, saldo e taxa de poupança
              </li>
              <li>
                <Icon name="check" size={14} />
                Separação entre gastos prioritários e não prioritários
              </li>
              <li>
                <Icon name="check" size={14} />
                Grupos com orçamentos mensais e alertas de excesso
              </li>
              <li>
                <Icon name="check" size={14} />
                Previsão de saldo com cenários de corte, inflação e crescimento
              </li>
              <li>
                <Icon name="check" size={14} />
                Lançamentos fixos mensais e únicos
              </li>
            </ul>
            <p className="about-foot">
              Saldo inicial configurado: <strong>{formatMoney(state.settings.initialBalance)}</strong>
              <br />
              Feito com React, TypeScript, Vite e SQLite. Conta e dados protegidos no servidor.
            </p>
          </div>
        </Card>
      </div>
    </div>
  )
}
