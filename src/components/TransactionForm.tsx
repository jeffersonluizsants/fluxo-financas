import { useState, type FormEvent } from 'react'
import type { Priority, Recurrence, Transaction, TxType } from '../types'
import { useStore } from '../store'
import { useConfirm, useToast } from './feedback'
import { Button, Field, Input, Modal, Segmented, Select, Textarea } from './ui'
import { Icon } from './Icon'
import { parseAmount, round2 } from '../lib/money'

interface Props {
  transaction?: Transaction
  defaultDate: string
  onClose: () => void
}

type Errors = Partial<Record<'description' | 'amount' | 'date' | 'groupId', string>>

export function TransactionForm({ transaction, defaultDate, onClose }: Props) {
  const { state, addTransaction, updateTransaction, deleteTransaction } = useStore()
  const toast = useToast()
  const confirm = useConfirm()

  const [type, setType] = useState<TxType>(transaction?.type ?? 'expense')
  const [description, setDescription] = useState(transaction?.description ?? '')
  const [amount, setAmount] = useState(
    transaction ? transaction.amount.toFixed(2).replace('.', ',') : '',
  )
  const [date, setDate] = useState(transaction?.date ?? defaultDate)
  const [groupId, setGroupId] = useState(
    transaction?.groupId ??
      state.groups.find((group) => group.type === (transaction?.type ?? 'expense'))?.id ??
      '',
  )
  const [priority, setPriority] = useState<Priority>(transaction?.priority ?? 'priority')
  const [recurrence, setRecurrence] = useState<Recurrence>(transaction?.recurrence ?? 'once')
  const [notes, setNotes] = useState(transaction?.notes ?? '')
  const [errors, setErrors] = useState<Errors>({})

  const groupOptions = state.groups.filter((group) => group.type === type)

  const changeType = (next: TxType) => {
    setType(next)
    const current = state.groups.find((group) => group.id === groupId)
    if (!current || current.type !== next) {
      setGroupId(state.groups.find((group) => group.type === next)?.id ?? '')
    }
  }

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    const parsed = parseAmount(amount)
    const nextErrors: Errors = {}
    if (!description.trim()) nextErrors.description = 'Informe uma descrição.'
    if (parsed === null || parsed <= 0) nextErrors.amount = 'Informe um valor maior que zero.'
    if (!date) nextErrors.date = 'Informe a data.'
    if (!groupId) nextErrors.groupId = 'Selecione um grupo.'

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors)
      return
    }

    const payload = {
      description: description.trim(),
      amount: round2(parsed as number),
      date,
      type,
      groupId,
      priority: type === 'income' ? ('priority' as Priority) : priority,
      recurrence,
      notes: notes.trim() || undefined,
    }

    if (transaction) {
      updateTransaction(transaction.id, payload)
      toast('Lançamento atualizado.')
    } else {
      addTransaction(payload)
      toast('Lançamento adicionado.')
    }
    onClose()
  }

  const handleDelete = async () => {
    if (!transaction) return
    const ok = await confirm({
      title: 'Excluir lançamento?',
      message:
        transaction.recurrence === 'monthly'
          ? `"${transaction.description}" é um lançamento fixo mensal e será removido de todos os meses.`
          : `"${transaction.description}" será removido permanentemente.`,
      confirmLabel: 'Excluir',
      tone: 'danger',
    })
    if (!ok) return
    deleteTransaction(transaction.id)
    toast('Lançamento excluído.', 'info')
    onClose()
  }

  return (
    <Modal
      title={transaction ? 'Editar lançamento' : 'Novo lançamento'}
      subtitle={
        transaction
          ? 'Ajuste os detalhes deste lançamento.'
          : 'Registre uma receita ou despesa no seu controle.'
      }
      onClose={onClose}
      footer={
        <div className="modal-foot-row">
          <div>
            {transaction && (
              <Button variant="ghost" icon="trash" className="danger-text" onClick={handleDelete}>
                Excluir
              </Button>
            )}
          </div>
          <div className="modal-foot-actions">
            <Button variant="ghost" onClick={onClose}>
              Cancelar
            </Button>
            <Button variant="primary" icon="check" type="submit" form="tx-form">
              Salvar
            </Button>
          </div>
        </div>
      }
    >
      <form id="tx-form" className="form" onSubmit={handleSubmit} noValidate>
        <Segmented
          value={type}
          ariaLabel="Tipo de lançamento"
          options={[
            { value: 'expense', label: 'Despesa', icon: 'arrowUpRight' },
            { value: 'income', label: 'Receita', icon: 'arrowDownRight' },
          ]}
          onChange={changeType}
          className="segmented-full"
        />

        <Field label="Descrição" htmlFor="tx-description" error={errors.description}>
          <Input
            id="tx-description"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder={type === 'income' ? 'Ex.: Salário, freelance…' : 'Ex.: Supermercado, aluguel…'}
            autoFocus
            maxLength={80}
          />
        </Field>

        <div className="form-row">
          <Field label="Valor" htmlFor="tx-amount" error={errors.amount}>
            <div className={`money-input ${errors.amount ? 'invalid' : ''}`}>
              <span>R$</span>
              <input
                id="tx-amount"
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
                placeholder="0,00"
                inputMode="decimal"
                autoComplete="off"
              />
            </div>
          </Field>
          <Field label="Data" htmlFor="tx-date" error={errors.date}>
            <Input
              id="tx-date"
              type="date"
              value={date}
              onChange={(event) => setDate(event.target.value)}
            />
          </Field>
        </div>

        <div className="form-row">
          <Field label="Grupo" htmlFor="tx-group" error={errors.groupId}>
            <Select
              id="tx-group"
              value={groupId}
              onChange={(event) => setGroupId(event.target.value)}
            >
              {groupOptions.map((group) => (
                <option key={group.id} value={group.id}>
                  {group.emoji} {group.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Repetição" htmlFor="tx-recurrence">
            <Segmented
              value={recurrence}
              ariaLabel="Repetição"
              options={[
                { value: 'once', label: 'Única' },
                { value: 'monthly', label: 'Fixa mensal' },
              ]}
              onChange={setRecurrence}
              className="segmented-full"
            />
          </Field>
        </div>

        {type === 'expense' && (
          <Field
            label="Prioridade"
            hint={
              priority === 'non_priority'
                ? 'Gastos não prioritários entram no simulador de corte da previsão.'
                : 'Gastos prioritários são mantidos integralmente na previsão.'
            }
          >
            <div className="priority-options">
              <button
                type="button"
                className={`priority-option ${priority === 'priority' ? 'active' : ''}`}
                onClick={() => setPriority('priority')}
                aria-pressed={priority === 'priority'}
              >
                <span className="priority-symbol priority-symbol-priority">
                  <Icon name="shield" size={17} />
                </span>
                <span className="priority-text">
                  <strong>Prioritário</strong>
                  <small>Essencial ou difícil de cortar</small>
                </span>
                {priority === 'priority' && <Icon name="check" size={16} className="priority-check" />}
              </button>
              <button
                type="button"
                className={`priority-option ${priority === 'non_priority' ? 'active' : ''}`}
                onClick={() => setPriority('non_priority')}
                aria-pressed={priority === 'non_priority'}
              >
                <span className="priority-symbol priority-symbol-non">
                  <Icon name="scissors" size={16} />
                </span>
                <span className="priority-text">
                  <strong>Não prioritário</strong>
                  <small>Pode ser reduzido ou adiado</small>
                </span>
                {priority === 'non_priority' && (
                  <Icon name="check" size={16} className="priority-check" />
                )}
              </button>
            </div>
          </Field>
        )}

        <Field
          label="Observações"
          htmlFor="tx-notes"
          hint="Opcional. Use para detalhes como parcelas, local ou forma de pagamento."
        >
          <Textarea
            id="tx-notes"
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            placeholder="Alguma anotação sobre este lançamento?"
            rows={2}
            maxLength={240}
          />
        </Field>

        {recurrence === 'monthly' && (
          <div className="notice notice-info">
            <Icon name="repeat" size={16} />
            <p>
              Este lançamento será repetido todos os meses a partir de {date.split('-').reverse().join('/')}.
              Editar ou excluir aqui afeta todas as ocorrências.
            </p>
          </div>
        )}
      </form>
    </Modal>
  )
}
