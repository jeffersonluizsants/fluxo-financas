import { useState, type FormEvent } from 'react'
import type {
  IncomeKind,
  PaymentMethod,
  Priority,
  Recurrence,
  Transaction,
  TransactionInput,
  TxType,
} from '../types'
import { useStore } from '../store'
import { useConfirm, useToast } from './feedback'
import { Button, Field, Input, Modal, Segmented, Select, Textarea } from './ui'
import { Icon } from './Icon'
import { parseAmount, round2 } from '../lib/money'
import { buildInstallments } from '../lib/installments'
import { isPaid } from '../lib/payments'
import { uid } from '../lib/id'

interface Props {
  transaction?: Transaction
  /** Ocorrência específica sendo editada (id ou id@YYYY-MM). */
  paymentKey?: string
  defaultDate: string
  onClose: () => void
}

type Errors = Partial<
  Record<'description' | 'amount' | 'date' | 'groupId' | 'installments', string>
>

export function TransactionForm({ transaction, paymentKey, defaultDate, onClose }: Props) {
  const {
    state,
    addTransaction,
    addTransactions,
    updateTransaction,
    deleteTransaction,
    setPaymentStatus,
  } = useStore()
  const toast = useToast()
  const confirm = useConfirm()

  const [type, setType] = useState<TxType>(transaction?.type ?? 'expense')
  const [description, setDescription] = useState(transaction?.description ?? '')
  const [amount, setAmount] = useState(
    transaction ? transaction.amount.toFixed(2).replace('.', ',') : '',
  )
  const [date, setDate] = useState(transaction?.date ?? defaultDate)
  const [dueDate, setDueDate] = useState(transaction?.dueDate ?? '')
  const [incomeKind, setIncomeKind] = useState<IncomeKind>(
    transaction?.incomeKind ??
      (transaction?.recurrence === 'monthly' ? 'fixed' : 'variable'),
  )
  const [groupId, setGroupId] = useState(
    transaction?.groupId ??
      state.groups.find((group) => group.type === (transaction?.type ?? 'expense'))?.id ??
      '',
  )
  const [priority, setPriority] = useState<Priority>(transaction?.priority ?? 'priority')
  const [recurrence, setRecurrence] = useState<Recurrence>(
    transaction?.installment ? 'once' : (transaction?.recurrence ?? 'once'),
  )
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(
    transaction?.paymentMethod ?? 'debit',
  )
  const [installments, setInstallments] = useState(String(transaction?.installment?.total ?? 1))
  const statusKey = paymentKey ?? transaction?.id ?? ''
  const [paid, setPaid] = useState(() =>
    transaction ? isPaid(state, statusKey, transaction) : true,
  )
  const [notes, setNotes] = useState(transaction?.notes ?? '')
  const [errors, setErrors] = useState<Errors>({})

  const groupOptions = state.groups.filter((group) => group.type === type)
  const parcelCount = Number(installments)
  const isEditingParcel = Boolean(transaction?.installment)

  const changeType = (next: TxType) => {
    setType(next)
    if (next === 'income' && parcelCount > 1) setInstallments('1')
    const current = state.groups.find((group) => group.id === groupId)
    if (!current || current.type !== next) {
      setGroupId(state.groups.find((group) => group.type === next)?.id ?? '')
    }
  }

  const changeInstallments = (value: string) => {
    const previous = Number(installments)
    setInstallments(value)
    const count = Number(value)
    if (count > 1) {
      setRecurrence('once')
      if (previous <= 1) setPaid(false)
    }
  }

  const changeRecurrence = (next: Recurrence) => {
    if (next === 'monthly' && parcelCount > 1) setInstallments('1')
    setRecurrence(next)
  }

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    const parsed = parseAmount(amount)
    const nextErrors: Errors = {}
    if (!description.trim()) nextErrors.description = 'Informe uma descrição.'
    if (parsed === null || parsed <= 0) nextErrors.amount = 'Informe um valor maior que zero.'
    if (!date) nextErrors.date = 'Informe a data.'
    if (!groupId) nextErrors.groupId = 'Selecione um grupo.'
    if (
      !transaction &&
      type === 'expense' &&
      (!Number.isInteger(parcelCount) || parcelCount < 1 || parcelCount > 60)
    ) {
      nextErrors.installments = 'Escolha entre 1 e 60 parcelas.'
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors)
      return
    }

    const base: Omit<TransactionInput, 'amount' | 'paid' | 'installment'> = {
      description: description.trim(),
      date,
      dueDate: dueDate || undefined,
      type,
      groupId,
      priority: type === 'income' ? 'priority' : priority,
      recurrence: isEditingParcel ? 'once' : recurrence,
      paymentMethod: type === 'expense' ? paymentMethod : undefined,
      incomeKind: type === 'income' ? incomeKind : undefined,
      notes: notes.trim() || undefined,
    }
    const value = round2(parsed as number)

    if (transaction) {
      updateTransaction(transaction.id, {
        ...base,
        amount: value,
        ...(transaction.installment ? { installment: transaction.installment } : {}),
      })
      if (paid !== isPaid(state, statusKey, transaction)) {
        setPaymentStatus([statusKey], paid)
      }
      toast('Lançamento atualizado.')
    } else if (type === 'expense' && parcelCount > 1) {
      addTransactions(buildInstallments(base, value, date, parcelCount, uid(), paid))
      toast(`${parcelCount} parcelas adicionadas.`)
    } else {
      addTransaction({ ...base, amount: value, paid })
      toast('Lançamento adicionado.')
    }
    onClose()
  }

  const handleDelete = async () => {
    if (!transaction) return
    const ok = await confirm({
      title: 'Excluir lançamento?',
      message: transaction.installment
        ? `A parcela ${transaction.installment.number}/${transaction.installment.total} de "${transaction.description}" será removida junto com as parcelas seguintes do mesmo parcelamento. As anteriores continuam salvas.`
        : transaction.recurrence === 'monthly'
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

        <div className="form-row form-row-3">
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
          <Field
            label={type === 'income' ? 'Data de entrada' : 'Data da compra'}
            htmlFor="tx-date"
            error={errors.date}
          >
            <Input
              id="tx-date"
              type="date"
              value={date}
              onChange={(event) => setDate(event.target.value)}
            />
          </Field>
          <Field
            label={type === 'income' ? 'Data de recebimento' : 'Data de vencimento'}
            htmlFor="tx-due-date"
            hint="Opcional."
          >
            <Input
              id="tx-due-date"
              type="date"
              value={dueDate}
              onChange={(event) => setDueDate(event.target.value)}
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
              onChange={changeRecurrence}
              className="segmented-full"
            />
          </Field>
        </div>

        <div className="form-row">
          {type === 'expense' ? (
            <Field
              label="Forma de pagamento"
              htmlFor="tx-payment-method"
              hint={paymentMethod === 'credit' ? 'Permite dividir em parcelas.' : undefined}
            >
              <Select
                id="tx-payment-method"
                value={paymentMethod}
                onChange={(event) => setPaymentMethod(event.target.value as PaymentMethod)}
              >
                <option value="debit">Débito</option>
                <option value="credit">Crédito</option>
              </Select>
            </Field>
          ) : (
            <Field
              label="Tipo de receita"
              hint={
                incomeKind === 'fixed'
                  ? 'Salário, aluguel ou outra entrada previsível.'
                  : 'Freelance, comissão ou entrada que varia.'
              }
            >
              <Segmented
                value={incomeKind}
                ariaLabel="Tipo de receita"
                options={[
                  { value: 'fixed', label: 'Fixa' },
                  { value: 'variable', label: 'Não fixa' },
                ]}
                onChange={setIncomeKind}
                className="segmented-full"
              />
            </Field>
          )}
          <Field label="Situação" hint="Você também pode alterar isso na lista de lançamentos.">
            <Segmented
              value={paid ? 'paid' : 'pending'}
              ariaLabel={type === 'income' ? 'Situação da receita' : 'Situação do pagamento'}
              options={[
                { value: 'paid', label: type === 'income' ? 'Recebido' : 'Pago' },
                { value: 'pending', label: 'Pendente' },
              ]}
              onChange={(value) => setPaid(value === 'paid')}
              className="segmented-full"
            />
          </Field>
        </div>

        {!transaction && type === 'expense' && (
          <Field
            label="Parcelamento"
            htmlFor="tx-installments"
            error={errors.installments}
            hint="Deixe 1 para pagamento à vista. Parcelas são criadas mensalmente a partir da data escolhida."
          >
            <div className="installment-input">
              <Input
                id="tx-installments"
                type="number"
                min={1}
                max={60}
                step={1}
                value={installments}
                onChange={(event) => changeInstallments(event.target.value)}
              />
              <span>{parcelCount > 1 ? 'parcelas' : 'à vista'}</span>
            </div>
          </Field>
        )}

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
          hint="Opcional. Use para detalhes como local, pedido ou cartão."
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

        {isEditingParcel && transaction?.installment && (
          <div className="notice notice-info">
            <Icon name="card" size={16} />
            <p>
              Esta é a parcela {transaction.installment.number} de {transaction.installment.total}.
              Alterar valor ou data afeta apenas esta parcela.
            </p>
          </div>
        )}

        {!transaction && type === 'expense' && parcelCount > 1 && (
          <div className="notice notice-info">
            <Icon name="card" size={16} />
            <p>
              Serão criadas {parcelCount} parcelas mensais a partir de{' '}
              {date.split('-').reverse().join('/')}. Você poderá marcar cada uma como paga na lista
              de lançamentos.
            </p>
          </div>
        )}

        {recurrence === 'monthly' && !isEditingParcel && (
          <div className="notice notice-info">
            <Icon name="repeat" size={16} />
            <p>
              Este lançamento será repetido todos os meses a partir de{' '}
              {date.split('-').reverse().join('/')}.
              Editar ou excluir aqui afeta todas as ocorrências.
            </p>
          </div>
        )}
      </form>
    </Modal>
  )
}
