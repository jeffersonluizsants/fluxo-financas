import { useState } from 'react'
import type { Priority, TxType } from '../types'
import { useStore } from '../store'
import { useConfirm, useToast } from '../components/feedback'
import { groupById, occurrencesForMonth, type TxOccurrence } from '../lib/analytics'
import { formatDate, formatFullDate, monthLabel, monthShort } from '../lib/date'
import { formatMoney } from '../lib/money'
import { isPaid, transactionIdFromKey } from '../lib/payments'
import { Badge, Button, Card, EmptyState, IconButton, Input, Select } from '../components/ui'
import { Icon } from '../components/Icon'

interface Props {
  month: string
  onNewTransaction: () => void
  onEditTransaction: (transaction: TxOccurrence['tx'], key: string) => void
}

type TypeFilter = 'all' | TxType
type PriorityFilter = 'all' | Priority
type StatusFilter = 'all' | 'paid' | 'pending'

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
}

export function Transactions({ month, onNewTransaction, onEditTransaction }: Props) {
  const { state, deleteTransaction, deleteTransactions, setPaymentStatus } = useStore()
  const confirm = useConfirm()
  const toast = useToast()

  const [search, setSearch] = useState('')
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all')
  const [groupFilter, setGroupFilter] = useState('all')
  const [priorityFilter, setPriorityFilter] = useState<PriorityFilter>('all')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [allMonths, setAllMonths] = useState(false)
  const [selected, setSelected] = useState<string[]>([])

  const rows: TxOccurrence[] = allMonths
    ? state.transactions
        .map((tx) => ({ tx, date: tx.date, key: tx.id }))
        .sort((a, b) => b.date.localeCompare(a.date))
    : occurrencesForMonth(state.transactions, month)

  const query = normalizeText(search.trim())
  const filtered = rows.filter(({ tx, key }) => {
    if (typeFilter !== 'all' && tx.type !== typeFilter) return false
    if (groupFilter !== 'all' && tx.groupId !== groupFilter) return false
    if (priorityFilter !== 'all') {
      if (tx.type !== 'expense' || tx.priority !== priorityFilter) return false
    }
    if (statusFilter !== 'all') {
      if (isPaid(state, key, tx) !== (statusFilter === 'paid')) return false
    }
    if (query) {
      const group = groupById(state.groups, tx.groupId)
      const haystack = normalizeText(
        `${tx.description} ${tx.notes ?? ''} ${group.name} ${group.emoji}`,
      )
      if (!haystack.includes(query)) return false
    }
    return true
  })

  const totals = filtered.reduce(
    (acc, { tx, key }) => {
      if (tx.type === 'income') acc.income += tx.amount
      else acc.expense += tx.amount
      if (!isPaid(state, key, tx)) {
        acc.pending += tx.amount
        acc.pendingCount += 1
      }
      return acc
    },
    { income: 0, expense: 0, pending: 0, pendingCount: 0 },
  )
  const net = totals.income - totals.expense
  const hasFilters =
    search.trim() !== '' ||
    typeFilter !== 'all' ||
    groupFilter !== 'all' ||
    priorityFilter !== 'all' ||
    statusFilter !== 'all'

  const clearFilters = () => {
    setSearch('')
    setTypeFilter('all')
    setGroupFilter('all')
    setPriorityFilter('all')
    setStatusFilter('all')
  }

  const selectedKeys = new Set(selected)
  const activeSelected = filtered.filter((row) => selectedKeys.has(row.key))
  const allSelected = filtered.length > 0 && activeSelected.length === filtered.length

  const toggleRow = (key: string) => {
    setSelected((current) =>
      current.includes(key) ? current.filter((item) => item !== key) : [...current, key],
    )
  }

  const toggleAll = () => {
    setSelected(allSelected ? [] : filtered.map((row) => row.key))
  }

  const clearSelection = () => setSelected([])

  const markSelected = (paid: boolean) => {
    const keys = activeSelected.map((row) => row.key)
    if (!keys.length) return
    setPaymentStatus(keys, paid)
    toast(paid ? `${keys.length} lançamento(s) marcado(s) como pagos.` : `${keys.length} lançamento(s) marcado(s) como pendentes.`)
    clearSelection()
  }

  const handleDeleteSelected = async () => {
    const ids = [...new Set(activeSelected.map((row) => transactionIdFromKey(row.key)))]
    if (!ids.length) return
    const hasRecurring = activeSelected.some((row) => row.tx.recurrence === 'monthly')
    const hasInstallment = activeSelected.some((row) => row.tx.installment)
    const parts = ['Os lançamentos selecionados serão removidos permanentemente.']
    if (hasRecurring) {
      parts.push(
        'Lançamentos fixos mensais serão removidos de todos os meses.',
      )
    }
    if (hasInstallment) {
      parts.push(
        'Ao excluir uma parcela, as parcelas seguintes do mesmo parcelamento também serão removidas.',
      )
    }
    const ok = await confirm({
      title: `Excluir ${ids.length} lançamento(s)?`,
      message: parts.join(' '),
      confirmLabel: 'Excluir',
      tone: 'danger',
    })
    if (!ok) return
    deleteTransactions(ids)
    clearSelection()
    toast(`${ids.length} lançamento(s) excluído(s).`, 'info')
  }

  const togglePaid = (row: TxOccurrence) => {
    const paid = !isPaid(state, row.key, row.tx)
    const income = row.tx.type === 'income'
    setPaymentStatus([row.key], paid)
    toast(
      paid
        ? income
          ? 'Receita marcada como recebida.'
          : 'Marcado como pago.'
        : 'Marcado como pendente.',
      'info',
    )
  }

  const handleDelete = async (tx: TxOccurrence['tx']) => {
    const ok = await confirm({
      title: 'Excluir lançamento?',
      message: tx.installment
        ? `A parcela ${tx.installment.number}/${tx.installment.total} de "${tx.description}" será removida junto com as parcelas seguintes do mesmo parcelamento. As anteriores continuam salvas.`
        : tx.recurrence === 'monthly'
          ? `"${tx.description}" é um lançamento fixo mensal e será removido de todos os meses.`
          : `"${tx.description}" será removido permanentemente.`,
      confirmLabel: 'Excluir',
      tone: 'danger',
    })
    if (!ok) return
    deleteTransaction(tx.id)
    setSelected((current) => current.filter((key) => transactionIdFromKey(key) !== tx.id))
    toast('Lançamento excluído.', 'info')
  }

  return (
    <div className="page-stack">
      <Card className="toolbar-card">
        <div className="toolbar">
          <div className="search">
            <Icon name="search" size={17} />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Buscar por descrição, grupo ou observação…"
              aria-label="Buscar lançamentos"
            />
            {search && (
              <button
                type="button"
                className="search-clear"
                onClick={() => setSearch('')}
                aria-label="Limpar busca"
              >
                <Icon name="x" size={14} />
              </button>
            )}
          </div>

          <div className="toolbar-filters">
            <Select
              value={typeFilter}
              onChange={(event) => setTypeFilter(event.target.value as TypeFilter)}
              aria-label="Filtrar por tipo"
            >
              <option value="all">Todos os tipos</option>
              <option value="expense">Despesas</option>
              <option value="income">Receitas</option>
            </Select>

            <Select
              value={groupFilter}
              onChange={(event) => setGroupFilter(event.target.value)}
              aria-label="Filtrar por grupo"
            >
              <option value="all">Todos os grupos</option>
              {state.groups.map((group) => (
                <option key={group.id} value={group.id}>
                  {group.emoji} {group.name}
                </option>
              ))}
            </Select>

            <Select
              value={priorityFilter}
              onChange={(event) => setPriorityFilter(event.target.value as PriorityFilter)}
              aria-label="Filtrar por prioridade"
            >
              <option value="all">Todas as prioridades</option>
              <option value="priority">Prioritários</option>
              <option value="non_priority">Não prioritários</option>
            </Select>

            <Select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value as StatusFilter)}
              aria-label="Filtrar por situação"
            >
              <option value="all">Todas as situações</option>
              <option value="paid">Pagos</option>
              <option value="pending">Pendentes</option>
            </Select>

            <label className="switch">
              <input
                type="checkbox"
                checked={allMonths}
                onChange={(event) => {
                  setAllMonths(event.target.checked)
                  clearSelection()
                }}
              />
              <span className="switch-track">
                <span className="switch-thumb" />
              </span>
              Todos os meses
            </label>
          </div>
        </div>

        <div className="toolbar-foot">
          <span>
            <Icon name="calendar" size={14} />
            {allMonths
              ? 'Exibindo lançamentos-base. Fixos mensais aparecem uma única vez.'
              : `Período: ${monthLabel(month)}`}
          </span>
          {hasFilters && (
            <button type="button" className="link-btn" onClick={clearFilters}>
              Limpar filtros
            </button>
          )}
        </div>
      </Card>

      <div className="summary-strip">
        <div className="summary-item">
          <span>Lançamentos</span>
          <strong>{filtered.length}</strong>
        </div>
        <div className="summary-item">
          <span>Receitas</span>
          <strong className="positive">{formatMoney(totals.income)}</strong>
        </div>
        <div className="summary-item">
          <span>Despesas</span>
          <strong className="negative">{formatMoney(totals.expense)}</strong>
        </div>
        <div className="summary-item">
          <span>Resultado</span>
          <strong className={net >= 0 ? 'positive' : 'negative'}>{formatMoney(net)}</strong>
        </div>
        <div className="summary-item">
          <span>Pendentes ({totals.pendingCount})</span>
          <strong className="warning-text">{formatMoney(totals.pending)}</strong>
        </div>
      </div>

      {activeSelected.length > 0 && (
        <div className="bulk-bar">
          <span>
            <Icon name="check" size={15} />
            {activeSelected.length} selecionado(s)
          </span>
          <div className="bulk-actions">
            <Button size="sm" icon="check" onClick={() => markSelected(true)}>
              Marcar pagos
            </Button>
            <Button size="sm" icon="clock" onClick={() => markSelected(false)}>
              Marcar pendentes
            </Button>
            <Button size="sm" variant="danger" icon="trash" onClick={handleDeleteSelected}>
              Excluir
            </Button>
            <IconButton icon="x" label="Limpar seleção" onClick={clearSelection} />
          </div>
        </div>
      )}

      <Card className="table-card">
        {filtered.length > 0 ? (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th className="col-select">
                    <input
                      type="checkbox"
                      checked={allSelected}
                      onChange={toggleAll}
                      aria-label="Selecionar todos os lançamentos exibidos"
                    />
                  </th>
                  <th className="col-date">Data</th>
                  <th>Descrição</th>
                  <th className="col-group">Grupo</th>
                  <th className="col-priority">Prioridade</th>
                  <th className="col-status">Situação</th>
                  <th className="col-amount">Valor</th>
                  <th className="col-actions" aria-label="Ações" />
                </tr>
              </thead>
              <tbody>
                {filtered.map((row) => {
                  const { tx, date, key } = row
                  const group = groupById(state.groups, tx.groupId)
                  const isIncome = tx.type === 'income'
                  const paid = isPaid(state, key, tx)
                  const hasMeta =
                    tx.paymentMethod === 'credit' ||
                    Boolean(tx.installment) ||
                    Boolean(tx.dueDate) ||
                    Boolean(tx.incomeKind)
                  return (
                    <tr key={key} className={selectedKeys.has(key) ? 'row-selected' : ''}>
                      <td className="col-select">
                        <input
                          type="checkbox"
                          checked={selectedKeys.has(key)}
                          onChange={() => toggleRow(key)}
                          aria-label={`Selecionar ${tx.description}`}
                        />
                      </td>
                      <td className="col-date nowrap">
                        {formatDate(date)}
                        {tx.recurrence === 'monthly' && (
                          <span className="repeat-mark" title="Fixo mensal">
                            <Icon name="repeat" size={12} />
                          </span>
                        )}
                      </td>
                      <td>
                        <div className="tx-desc">
                          <strong>{tx.description}</strong>
                          {tx.notes && <small>{tx.notes}</small>}
                          {hasMeta && (
                            <div className="tx-meta">
                              {tx.paymentMethod === 'credit' && (
                                <span className="tx-tag" title="Pagamento a crédito">
                                  <Icon name="card" size={11} /> Crédito
                                </span>
                              )}
                              {tx.installment && (
                                <span className="tx-tag" title="Parcela do plano">
                                  {tx.installment.number}/{tx.installment.total}
                                </span>
                              )}
                              {tx.dueDate && (
                                <span
                                  className="tx-tag"
                                  title={`${isIncome ? 'Recebimento' : 'Vencimento'}: ${formatFullDate(
                                    tx.dueDate,
                                  )}`}
                                >
                                  <Icon name="calendar" size={11} />
                                  {isIncome ? 'Recebe' : 'Vence'} {formatDate(tx.dueDate)}
                                </span>
                              )}
                              {tx.incomeKind && (
                                <span className="tx-tag" title="Tipo de receita">
                                  {tx.incomeKind === 'fixed' ? 'Fixa' : 'Não fixa'}
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      </td>
                      <td className="col-group">
                        <span className="group-chip">
                          <span
                            className="group-chip-dot"
                            style={{ background: group.color }}
                          />
                          {group.emoji} {group.name}
                        </span>
                      </td>
                      <td className="col-priority">
                        {isIncome ? (
                          <Badge tone="income" dot>
                            Receita
                          </Badge>
                        ) : (
                          <Badge tone={tx.priority === 'priority' ? 'priority' : 'non'} dot>
                            {tx.priority === 'priority' ? 'Prioritário' : 'Não prioritário'}
                          </Badge>
                        )}
                      </td>
                      <td className="col-status">
                        <div className="status-cell">
                          <Badge tone={paid ? 'success' : 'warning'} dot>
                            {isIncome ? (paid ? 'Recebido' : 'Pendente') : paid ? 'Pago' : 'Pendente'}
                          </Badge>
                          <IconButton
                            icon={paid ? 'clock' : 'check'}
                            label={
                              paid
                                ? 'Marcar como pendente'
                                : isIncome
                                  ? 'Marcar como recebido'
                                  : 'Marcar como pago'
                            }
                            onClick={() => togglePaid(row)}
                          />
                        </div>
                      </td>
                      <td
                        className={`col-amount nowrap ${isIncome ? 'income' : 'expense'} ${
                          paid ? '' : 'pending-amount'
                        }`}
                      >
                        {isIncome ? '+' : '−'} {formatMoney(tx.amount)}
                      </td>
                      <td className="col-actions">
                        <div className="row-actions">
                          <IconButton
                            icon="edit"
                            label="Editar lançamento"
                            onClick={() => onEditTransaction(tx, key)}
                          />
                          <IconButton
                            icon="trash"
                            label="Excluir lançamento"
                            tone="danger"
                            onClick={() => handleDelete(tx)}
                          />
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            icon={hasFilters ? 'search' : 'list'}
            title={hasFilters ? 'Nenhum resultado encontrado' : 'Nenhum lançamento neste período'}
            description={
              hasFilters
                ? 'Tente ajustar a busca ou remover alguns filtros.'
                : `Comece registrando uma receita ou despesa de ${monthShort(month).toLowerCase()}.`
            }
            action={
              hasFilters ? (
                <Button variant="soft" onClick={clearFilters}>
                  Limpar filtros
                </Button>
              ) : (
                <Button variant="primary" icon="plus" onClick={onNewTransaction}>
                  Novo lançamento
                </Button>
              )
            }
          />
        )}
      </Card>
    </div>
  )
}
