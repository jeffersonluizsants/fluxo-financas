import { useState } from 'react'
import type { Priority, Transaction, TxType } from '../types'
import { useStore } from '../store'
import { useConfirm, useToast } from '../components/feedback'
import { groupById, occurrencesForMonth } from '../lib/analytics'
import { formatDate, monthLabel, monthShort } from '../lib/date'
import { formatMoney } from '../lib/money'
import { Badge, Button, Card, EmptyState, IconButton, Input, Select } from '../components/ui'
import { Icon } from '../components/Icon'

interface Props {
  month: string
  onNewTransaction: () => void
  onEditTransaction: (transaction: Transaction) => void
}

type TypeFilter = 'all' | TxType
type PriorityFilter = 'all' | Priority

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
}

export function Transactions({ month, onNewTransaction, onEditTransaction }: Props) {
  const { state, deleteTransaction } = useStore()
  const confirm = useConfirm()
  const toast = useToast()

  const [search, setSearch] = useState('')
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all')
  const [groupFilter, setGroupFilter] = useState('all')
  const [priorityFilter, setPriorityFilter] = useState<PriorityFilter>('all')
  const [allMonths, setAllMonths] = useState(false)

  const rows = allMonths
    ? state.transactions
        .map((tx) => ({ tx, date: tx.date, key: tx.id }))
        .sort((a, b) => b.date.localeCompare(a.date))
    : occurrencesForMonth(state.transactions, month)

  const query = normalizeText(search.trim())
  const filtered = rows.filter(({ tx }) => {
    if (typeFilter !== 'all' && tx.type !== typeFilter) return false
    if (groupFilter !== 'all' && tx.groupId !== groupFilter) return false
    if (priorityFilter !== 'all') {
      if (tx.type !== 'expense' || tx.priority !== priorityFilter) return false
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
    (acc, { tx }) => {
      if (tx.type === 'income') acc.income += tx.amount
      else acc.expense += tx.amount
      return acc
    },
    { income: 0, expense: 0 },
  )
  const net = totals.income - totals.expense
  const hasFilters =
    search.trim() !== '' ||
    typeFilter !== 'all' ||
    groupFilter !== 'all' ||
    priorityFilter !== 'all'

  const clearFilters = () => {
    setSearch('')
    setTypeFilter('all')
    setGroupFilter('all')
    setPriorityFilter('all')
  }

  const handleDelete = async (tx: Transaction) => {
    const ok = await confirm({
      title: 'Excluir lançamento?',
      message:
        tx.recurrence === 'monthly'
          ? `"${tx.description}" é um lançamento fixo mensal e será removido de todos os meses.`
          : `"${tx.description}" será removido permanentemente.`,
      confirmLabel: 'Excluir',
      tone: 'danger',
    })
    if (!ok) return
    deleteTransaction(tx.id)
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

            <label className="switch">
              <input
                type="checkbox"
                checked={allMonths}
                onChange={(event) => setAllMonths(event.target.checked)}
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
      </div>

      <Card className="table-card">
        {filtered.length > 0 ? (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th className="col-date">Data</th>
                  <th>Descrição</th>
                  <th className="col-group">Grupo</th>
                  <th className="col-priority">Prioridade</th>
                  <th className="col-amount">Valor</th>
                  <th className="col-actions" aria-label="Ações" />
                </tr>
              </thead>
              <tbody>
                {filtered.map(({ tx, date, key }) => {
                  const group = groupById(state.groups, tx.groupId)
                  const isIncome = tx.type === 'income'
                  return (
                    <tr key={key}>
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
                      <td className={`col-amount nowrap ${isIncome ? 'income' : 'expense'}`}>
                        {isIncome ? '+' : '−'} {formatMoney(tx.amount)}
                      </td>
                      <td className="col-actions">
                        <div className="row-actions">
                          <IconButton
                            icon="edit"
                            label="Editar lançamento"
                            onClick={() => onEditTransaction(tx)}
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
