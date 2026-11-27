import { useState, type FormEvent } from 'react'
import type { Group, TxType } from '../types'
import { useStore } from '../store'
import { useToast } from './feedback'
import { Button, Field, Input, Modal, Segmented } from './ui'
import { parseAmount, round2 } from '../lib/money'

const EMOJIS = [
  '🏠',
  '🛒',
  '🍽️',
  '🚗',
  '⛽',
  '💊',
  '📚',
  '🎓',
  '🎮',
  '✈️',
  '👕',
  '💡',
  '📱',
  '💻',
  '🎁',
  '🐾',
  '💇',
  '🏋️',
  '☕',
  '🍺',
  '🎬',
  '🎵',
  '📺',
  '🧾',
  '💰',
  '💼',
  '📦',
  '🧸',
]

const COLORS = [
  '#0d9488',
  '#10b981',
  '#84cc16',
  '#f59e0b',
  '#f97316',
  '#ef4444',
  '#ec4899',
  '#8b5cf6',
  '#6366f1',
  '#0ea5e9',
  '#14b8a6',
  '#64748b',
]

interface Props {
  group?: Group
  onClose: () => void
}

export function GroupForm({ group, onClose }: Props) {
  const { state, addGroup, updateGroup } = useStore()
  const toast = useToast()

  const [name, setName] = useState(group?.name ?? '')
  const [type, setType] = useState<TxType>(group?.type ?? 'expense')
  const [emoji, setEmoji] = useState(group?.emoji ?? '🛒')
  const [color, setColor] = useState(group?.color ?? COLORS[0])
  const [budget, setBudget] = useState(
    group && group.budget > 0 ? group.budget.toFixed(2).replace('.', ',') : '',
  )
  const [errors, setErrors] = useState<{ name?: string; budget?: string }>({})

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    const nextErrors: { name?: string; budget?: string } = {}
    const trimmed = name.trim()

    if (!trimmed) nextErrors.name = 'Dê um nome ao grupo.'
    else if (
      state.groups.some(
        (item) =>
          item.id !== group?.id &&
          item.type === type &&
          item.name.trim().toLowerCase() === trimmed.toLowerCase(),
      )
    ) {
      nextErrors.name = 'Já existe um grupo com esse nome.'
    }

    const parsedBudget = type === 'expense' ? parseAmount(budget) : 0
    if (type === 'expense' && budget.trim() && (parsedBudget === null || parsedBudget < 0)) {
      nextErrors.budget = 'Informe um orçamento válido.'
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors)
      return
    }

    const payload = {
      name: trimmed,
      type,
      emoji,
      color,
      budget: type === 'expense' ? round2(parsedBudget ?? 0) : 0,
    }

    if (group) {
      updateGroup(group.id, payload)
      toast('Grupo atualizado.')
    } else {
      addGroup(payload)
      toast('Grupo criado.')
    }
    onClose()
  }

  return (
    <Modal
      title={group ? 'Editar grupo' : 'Novo grupo'}
      subtitle="Organize seus lançamentos e defina um orçamento mensal."
      onClose={onClose}
      footer={
        <div className="modal-foot-row">
          <span />
          <div className="modal-foot-actions">
            <Button variant="ghost" onClick={onClose}>
              Cancelar
            </Button>
            <Button variant="primary" icon="check" type="submit" form="group-form">
              Salvar
            </Button>
          </div>
        </div>
      }
    >
      <form id="group-form" className="form" onSubmit={handleSubmit} noValidate>
        <div className="group-preview" style={{ borderColor: `${color}55` }}>
          <span className="group-preview-emoji" style={{ background: `${color}1f`, color }}>
            {emoji}
          </span>
          <div>
            <strong>{name.trim() || 'Nome do grupo'}</strong>
            <span>{type === 'income' ? 'Grupo de receitas' : 'Grupo de despesas'}</span>
          </div>
          <span className="group-preview-dot" style={{ background: color }} />
        </div>

        <Segmented
          value={type}
          ariaLabel="Tipo de grupo"
          options={[
            { value: 'expense', label: 'Despesas', icon: 'arrowUpRight' },
            { value: 'income', label: 'Receitas', icon: 'arrowDownRight' },
          ]}
          onChange={(next) => {
            setType(next)
            if (next === 'income') setBudget('')
          }}
          className="segmented-full"
        />

        <Field label="Nome do grupo" htmlFor="group-name" error={errors.name}>
          <Input
            id="group-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Ex.: Mercado, transporte, lazer…"
            autoFocus
            maxLength={32}
          />
        </Field>

        <Field label="Ícone">
          <div className="emoji-grid">
            {EMOJIS.map((item) => (
              <button
                key={item}
                type="button"
                className={`emoji-btn ${emoji === item ? 'active' : ''}`}
                onClick={() => setEmoji(item)}
                aria-label={`Ícone ${item}`}
                aria-pressed={emoji === item}
              >
                {item}
              </button>
            ))}
          </div>
        </Field>

        <Field label="Cor">
          <div className="color-grid">
            {COLORS.map((item) => (
              <button
                key={item}
                type="button"
                className={`color-swatch ${color === item ? 'active' : ''}`}
                style={{ background: item }}
                onClick={() => setColor(item)}
                aria-label={`Cor ${item}`}
                aria-pressed={color === item}
              />
            ))}
          </div>
        </Field>

        {type === 'expense' && (
          <Field
            label="Orçamento mensal"
            htmlFor="group-budget"
            error={errors.budget}
            hint="Opcional. Usado para acompanhar o quanto do limite já foi gasto."
          >
            <div className={`money-input ${errors.budget ? 'invalid' : ''}`}>
              <span>R$</span>
              <input
                id="group-budget"
                value={budget}
                onChange={(event) => setBudget(event.target.value)}
                placeholder="0,00"
                inputMode="decimal"
                autoComplete="off"
              />
            </div>
          </Field>
        )}
      </form>
    </Modal>
  )
}
