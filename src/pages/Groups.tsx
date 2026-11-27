import { useState } from 'react'
import type { Group } from '../types'
import { useStore } from '../store'
import { useConfirm, useToast } from '../components/feedback'
import { GroupForm } from '../components/GroupForm'
import {
  occurrencesForMonth,
  summarizeMonth,
} from '../lib/analytics'
import { currentMonth, monthLabel, monthShort } from '../lib/date'
import { formatMoney, formatPercent } from '../lib/money'
import { Button, Card, IconButton, Progress } from '../components/ui'
import { Icon } from '../components/Icon'

export function Groups() {
  const { state, deleteGroup } = useStore()
  const confirm = useConfirm()
  const toast = useToast()
  const [form, setForm] = useState<{ group?: Group } | null>(null)

  const month = currentMonth()
  const summary = summarizeMonth(state.transactions, month)
  const occurrences = occurrencesForMonth(state.transactions, month)
  const counts = new Map<string, number>()
  for (const { tx } of occurrences) {
    counts.set(tx.groupId, (counts.get(tx.groupId) ?? 0) + 1)
  }

  const expenseGroups = state.groups.filter((group) => group.type === 'expense')
  const incomeGroups = state.groups.filter((group) => group.type === 'income')
  const totalBudget = expenseGroups.reduce((sum, group) => sum + group.budget, 0)
  const budgetedSpent = expenseGroups.reduce(
    (sum, group) => sum + (group.budget > 0 ? (summary.expenseByGroup[group.id] ?? 0) : 0),
    0,
  )
  const overCount = expenseGroups.filter(
    (group) => group.budget > 0 && (summary.expenseByGroup[group.id] ?? 0) > group.budget,
  ).length
  const remaining = totalBudget - budgetedSpent

  const handleDelete = async (group: Group) => {
    const sameType = state.groups.filter((item) => item.type === group.type)
    if (sameType.length <= 1) {
      toast(
        `Mantenha ao menos um grupo de ${group.type === 'income' ? 'receitas' : 'despesas'}.`,
        'error',
      )
      return
    }
    const used = state.transactions.filter((tx) => tx.groupId === group.id).length
    const ok = await confirm({
      title: 'Excluir grupo?',
      message:
        used > 0
          ? `"${group.name}" possui ${used} lançamento(s). Eles serão movidos para o grupo "Outros".`
          : `"${group.name}" será removido permanentemente.`,
      confirmLabel: 'Excluir',
      tone: 'danger',
    })
    if (!ok) return
    deleteGroup(group.id)
    toast('Grupo excluído.', 'info')
  }

  return (
    <div className="page-stack">
      <Card className="groups-overview">
        <div className="overview-main">
          <span className="eyebrow">
            <Icon name="target" size={14} />
            Orçamento de {monthLabel(month).toLowerCase()}
          </span>
          <h2>
            {formatMoney(budgetedSpent)}
            <em> de {formatMoney(totalBudget)}</em>
          </h2>
          <Progress
            value={budgetedSpent}
            max={totalBudget || 1}
            tone={remaining < 0 ? 'danger' : 'brand'}
          />
          <p>
            {totalBudget === 0
              ? 'Nenhum orçamento definido ainda. Adicione um limite mensal aos seus grupos.'
              : remaining >= 0
                ? `${formatMoney(remaining)} ainda disponíveis nos grupos com orçamento.`
                : `${formatMoney(Math.abs(remaining))} acima do orçamento previsto.`}
          </p>
        </div>
        <div className="overview-stats">
          <div>
            <span>Gasto total</span>
            <strong>{formatMoney(summary.expense)}</strong>
          </div>
          <div>
            <span>Grupos com orçamento</span>
            <strong>{expenseGroups.filter((group) => group.budget > 0).length}</strong>
          </div>
          <div>
            <span>Acima do limite</span>
            <strong className={overCount > 0 ? 'negative' : ''}>{overCount}</strong>
          </div>
        </div>
        <Button variant="primary" icon="plus" onClick={() => setForm({})}>
          Novo grupo
        </Button>
      </Card>

      <div className="section-head">
        <div>
          <h2>Grupos de despesas</h2>
          <p>Defina limites mensais e acompanhe o consumo de {monthShort(month).toLowerCase()}.</p>
        </div>
      </div>

      <div className="group-grid">
        {expenseGroups.map((group) => {
          const spent = summary.expenseByGroup[group.id] ?? 0
          const percent = group.budget > 0 ? (spent / group.budget) * 100 : 0
          const over = group.budget > 0 && spent > group.budget
          return (
            <Card key={group.id} className={`group-card ${over ? 'group-card-over' : ''}`}>
              <div className="group-card-head">
                <span
                  className="group-emoji"
                  style={{ background: `${group.color}1f`, color: group.color }}
                >
                  {group.emoji}
                </span>
                <div className="group-card-title">
                  <strong>{group.name}</strong>
                  <span>
                    {counts.get(group.id) ?? 0} lançamento{(counts.get(group.id) ?? 0) === 1 ? '' : 's'}
                  </span>
                </div>
                <div className="row-actions">
                  <IconButton
                    icon="edit"
                    label={`Editar ${group.name}`}
                    onClick={() => setForm({ group })}
                  />
                  <IconButton
                    icon="trash"
                    label={`Excluir ${group.name}`}
                    tone="danger"
                    onClick={() => handleDelete(group)}
                  />
                </div>
              </div>

              {group.budget > 0 ? (
                <>
                  <div className="group-amounts">
                    <strong className={over ? 'negative' : ''}>{formatMoney(spent)}</strong>
                    <span>de {formatMoney(group.budget)}</span>
                  </div>
                  <Progress
                    value={spent}
                    max={group.budget}
                    tone={over ? 'danger' : percent >= 80 ? 'warning' : 'brand'}
                  />
                  <div className="group-card-foot">
                    <span>{formatPercent(percent)} usado</span>
                    <span className={over ? 'negative' : 'positive'}>
                      {over
                        ? `${formatMoney(spent - group.budget)} acima`
                        : `${formatMoney(group.budget - spent)} livres`}
                    </span>
                  </div>
                </>
              ) : (
                <div className="group-no-budget">
                  <strong>{formatMoney(spent)}</strong>
                  <span>gastos no mês · sem orçamento definido</span>
                  <button type="button" className="link-btn" onClick={() => setForm({ group })}>
                    Definir orçamento
                  </button>
                </div>
              )}
            </Card>
          )
        })}
      </div>

      <div className="section-head">
        <div>
          <h2>Grupos de receitas</h2>
          <p>Organize as entradas por origem.</p>
        </div>
      </div>

      <div className="income-group-grid">
        {incomeGroups.map((group) => {
          const received = summary.incomeByGroup[group.id] ?? 0
          return (
            <Card key={group.id} className="income-group-card">
              <span
                className="group-emoji"
                style={{ background: `${group.color}1f`, color: group.color }}
              >
                {group.emoji}
              </span>
              <div className="income-group-main">
                <strong>{group.name}</strong>
                <span>
                  {counts.get(group.id) ?? 0} lançamento{(counts.get(group.id) ?? 0) === 1 ? '' : 's'} em{' '}
                  {monthShort(month).toLowerCase()}
                </span>
              </div>
              <strong className="income-group-value">{formatMoney(received)}</strong>
              <div className="row-actions">
                <IconButton
                  icon="edit"
                  label={`Editar ${group.name}`}
                  onClick={() => setForm({ group })}
                />
                <IconButton
                  icon="trash"
                  label={`Excluir ${group.name}`}
                  tone="danger"
                  onClick={() => handleDelete(group)}
                />
              </div>
            </Card>
          )
        })}
      </div>

      <div className="notice notice-info">
        <Icon name="info" size={16} />
        <p>
          Ao excluir um grupo com lançamentos, eles são movidos para o grupo "Outros" do mesmo tipo.
          Orçamentos consideram apenas as despesas do mês atual.
        </p>
      </div>

      {form && <GroupForm group={form.group} onClose={() => setForm(null)} />}
    </div>
  )
}
