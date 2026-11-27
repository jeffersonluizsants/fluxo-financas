import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { api } from '../lib/api'
import { useStore } from '../store'
import { useToast } from '../components/feedback'
import { Button, Card, CardHead } from '../components/ui'
import { Icon, type IconName } from '../components/Icon'

interface Insight {
  tone: 'success' | 'warning' | 'info'
  title: string
  text: string
}

interface Overview {
  enabled: boolean
  model: string | null
  insights: Insight[]
  suggestions: string[]
}

interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  source?: 'ai' | 'local'
  warning?: string
  pending?: boolean
  error?: boolean
}

const TONE_ICON: Record<Insight['tone'], IconName> = {
  success: 'check',
  warning: 'alert',
  info: 'sparkles',
}

let seq = 0
function nextId(): string {
  seq += 1
  return `m-${Date.now()}-${seq}`
}

const MONEY_RE = /R\$\s?-?\d[\d.,]*/g

function maskMoney(text: string): string {
  return text.replace(MONEY_RE, 'R$ ••••')
}

/** Substitui valores monetários e o nome da pessoa por máscaras no modo privacidade. */
function maskSensitive(text: string, hidden: boolean, name: string): string {
  if (!hidden) return text
  let out = maskMoney(text)
  const first = name.trim().split(' ')[0]
  if (first.length > 1) {
    out = out.replace(new RegExp(first.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), '••••')
  }
  return out
}

/** Renderização leve: negrito, listas e parágrafos (sem dependências). */
function RichText({
  text,
  hidden,
  name,
}: {
  text: string
  hidden: boolean
  name: string
}) {
  const content = maskSensitive(text, hidden, name)
  const lines = content.split('\n')

  const renderInline = (line: string, key: string): ReactNode => {
    const parts = line.split(/(\*\*[^*]+\*\*)/g).filter(Boolean)
    return parts.map((part, index) =>
      part.startsWith('**') && part.endsWith('**') ? (
        <strong key={`${key}-${index}`}>{part.slice(2, -2)}</strong>
      ) : (
        <span key={`${key}-${index}`}>{part}</span>
      ),
    )
  }

  return (
    <div className="chat-text">
      {lines.map((line, index) => {
        const key = `l-${index}`
        if (line.trim() === '') return <span key={key} className="chat-gap" />
        if (/^\s*[•\-]\s+/.test(line)) {
          return (
            <p key={key} className="chat-bullet">
              <span className="chat-bullet-dot" aria-hidden="true" />
              <span>{renderInline(line.replace(/^\s*[•\-]\s+/, ''), key)}</span>
            </p>
          )
        }
        if (/^\s*\d+\.\s+/.test(line)) {
          return (
            <p key={key} className="chat-item">
              {renderInline(line.trim(), key)}
            </p>
          )
        }
        return (
          <p key={key} className="chat-para">
            {renderInline(line, key)}
          </p>
        )
      })}
    </div>
  )
}

export function Assistant() {
  const { state, privacy } = useStore()
  const toast = useToast()

  const [overview, setOverview] = useState<Overview | null>(null)
  const [loadingOverview, setLoadingOverview] = useState(true)
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)

  const scrollRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)

  const loadOverview = useCallback(async () => {
    setLoadingOverview(true)
    try {
      const data = await api.assistantOverview()
      setOverview(data)
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Não foi possível carregar as dicas.', 'error')
    } finally {
      setLoadingOverview(false)
    }
  }, [toast])

  useEffect(() => {
    void loadOverview()
  }, [loadOverview])

  useEffect(() => {
    const node = scrollRef.current
    if (node) node.scrollTop = node.scrollHeight
  }, [messages])

  useEffect(() => {
    const node = inputRef.current
    if (!node) return
    node.style.height = 'auto'
    node.style.height = `${Math.min(node.scrollHeight, 130)}px`
  }, [input])

  const firstName = state.settings.name.trim().split(' ')[0]

  const send = useCallback(
    async (raw: string) => {
      const question = raw.trim()
      if (!question || sending) return

      const userMessage: ChatMessage = { id: nextId(), role: 'user', content: question }
      const pendingId = nextId()
      const history = [...messages, userMessage]

      setMessages([
        ...history,
        { id: pendingId, role: 'assistant', content: '', pending: true },
      ])
      setInput('')
      setSending(true)

      try {
        const data = await api.assistantChat(
          history
            .filter((message) => !message.pending && !message.error)
            .map((message) => ({ role: message.role, content: message.content })),
        )
        setMessages((current) =>
          current.map((message) =>
            message.id === pendingId
              ? {
                  id: pendingId,
                  role: 'assistant',
                  content: data.reply,
                  source: data.source,
                  warning: data.warning,
                }
              : message,
          ),
        )
        if (data.insights) {
          setOverview((current) =>
            current
              ? { ...current, insights: data.insights ?? current.insights, suggestions: data.suggestions ?? current.suggestions }
              : current,
          )
        }
      } catch (error) {
        const text =
          error instanceof Error ? error.message : 'Não foi possível falar com o assistente.'
        setMessages((current) =>
          current.map((message) =>
            message.id === pendingId
              ? { id: pendingId, role: 'assistant', content: text, error: true }
              : message,
          ),
        )
      } finally {
        setSending(false)
        inputRef.current?.focus()
      }
    },
    [messages, sending],
  )

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    void send(input)
  }

  const handleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      void send(input)
    }
  }

  const clearChat = () => {
    setMessages([])
    toast('Conversa limpa.', 'info')
  }

  const suggestions = overview?.suggestions ?? []

  return (
    <div className="page-stack assistant-page">
      <div className="assistant-grid">
        <Card className="chat-card">
          <div className="chat-head">
            <div className="chat-head-id">
              <span className="chat-avatar">
                <Icon name="sparkles" size={18} />
              </span>
              <div>
                <strong>Assistente Fluxo</strong>
                <span>
                  {overview?.enabled
                    ? `IA conectada${overview.model ? ` · ${overview.model}` : ''}`
                    : 'Análise inteligente local'}
                </span>
              </div>
            </div>
            {messages.length > 0 && (
              <button type="button" className="chat-clear" onClick={clearChat}>
                <Icon name="trash" size={14} />
                Limpar
              </button>
            )}
          </div>

          <div className="chat-body" ref={scrollRef}>
            {messages.length === 0 ? (
              <div className="chat-intro">
                <span className="chat-intro-icon">
                  <Icon name="sparkles" size={26} />
                </span>
                <h2>
                  {firstName && !privacy ? `Olá, ${firstName}!` : 'Olá!'} Como posso ajudar?
                </h2>
                <p>
                  Eu analiso seus lançamentos, orçamentos e projeções para responder perguntas e
                  sugerir melhorias. Experimente uma das perguntas abaixo.
                </p>
                <div className="chat-suggestions">
                  {suggestions.map((suggestion) => (
                    <button
                      key={suggestion}
                      type="button"
                      className="chat-chip"
                      onClick={() => void send(suggestion)}
                    >
                      {suggestion}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((message) => (
                <div
                  key={message.id}
                  className={`chat-row chat-row-${message.role}${message.error ? ' chat-row-error' : ''}`}
                >
                  {message.role === 'assistant' && (
                    <span className="chat-avatar chat-avatar-small">
                      <Icon name={message.error ? 'alert' : 'sparkles'} size={14} />
                    </span>
                  )}
                  <div className={`chat-bubble chat-bubble-${message.role}`}>
                    {message.pending ? (
                      <span className="chat-typing" aria-label="Escrevendo">
                        <i />
                        <i />
                        <i />
                      </span>
                    ) : (
                      <RichText text={message.content} hidden={privacy} name={firstName} />
                    )}
                    {message.warning && (
                      <p className="chat-warning">
                        <Icon name="alert" size={12} />
                        {message.warning}
                      </p>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>

          <form className="chat-composer" onSubmit={handleSubmit}>
            <textarea
              ref={inputRef}
              className="chat-input"
              value={input}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Pergunte sobre gastos, orçamentos, economia…"
              rows={1}
              maxLength={2000}
              aria-label="Mensagem para o assistente"
            />
            <Button
              variant="primary"
              type="submit"
              icon="send"
              disabled={sending || input.trim().length === 0}
            >
              Enviar
            </Button>
          </form>
          <p className="chat-disclaimer">
            <Icon name="shield" size={12} />
            O assistente usa apenas os dados da sua conta. Não substitui um profissional
            certificado.
          </p>
        </Card>

        <div className="assistant-side">
          <Card>
            <CardHead
              title="Análise do seu mês"
              subtitle="Gerada a partir dos seus lançamentos."
              icon="sparkles"
              action={
                <Button
                  variant="ghost"
                  icon="refresh"
                  onClick={() => void loadOverview()}
                  disabled={loadingOverview}
                  aria-label="Atualizar análise"
                />
              }
            />
            {loadingOverview && !overview ? (
              <div className="insight-skeleton">
                <span />
                <span />
                <span />
              </div>
            ) : overview && overview.insights.length > 0 ? (
              <ul className="insight-list">
                {overview.insights.map((insight, index) => (
                  <li key={`${insight.title}-${index}`} className={`insight insight-${insight.tone}`}>
                    <span className="insight-icon">
                      <Icon name={TONE_ICON[insight.tone] ?? 'sparkles'} size={14} />
                    </span>
                    <div>
                      <strong>{insight.title}</strong>
                      <p>{privacy ? maskMoney(insight.text) : insight.text}</p>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="insight-empty">
                Adicione lançamentos para receber uma análise personalizada.
              </p>
            )}
          </Card>

          <Card>
            <CardHead title="Como funciona" icon="shield" />
            <ul className="assistant-facts">
              <li>
                <Icon name="check" size={14} />
                Lê seus grupos, orçamentos e projeções.
              </li>
              <li>
                <Icon name="check" size={14} />
                {overview?.enabled
                  ? 'Usa um provedor de IA configurado pelo administrador.'
                  : 'Sem chave de IA: respostas geradas por análise local.'}
              </li>
              <li>
                <Icon name="check" size={14} />
                Nunca envia senhas nem dados de acesso.
              </li>
            </ul>
          </Card>
        </div>
      </div>
    </div>
  )
}
