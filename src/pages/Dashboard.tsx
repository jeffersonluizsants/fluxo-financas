import type { ReactNode } from 'react'
import type { Route, Transaction } from '../types'
import { useStore } from '../store'
import {
  balanceAtEndOfMonth,
  budgetStatus,
  expenseByGroup,
  occurrencesForMonth,
  summarizeMonth,
  trendPercent,
} from '../lib/analytics'
import {
  addMonths,
  earliestMonth,
  formatDate,
  lastNMonths,
  monthLabel,
  monthShort,
} from '../lib/date'
import { formatMoney, formatPercent } from '../lib/money'
import { Button, Card, CardHead, EmptyState, Progress } from '../components/ui'
import { useToast } from '../components/feedback'
import { Icon, type IconName } from '../components/Icon'
import { DonutChart, IncomeExpenseChart } from '../components/charts'

interface Props {
  month: string
  onNavigate: (route: Route) => void
  onNewTransaction: () => void
  onEditTransaction: (transaction: Transaction, key: string) => void
}

function Trend({
  value,
  goodWhenUp,
  label = 'vs. mês anterior',
}: {
  value: number | null
  goodWhenUp: boolean
  label?: string
}) {
  if (value === null) return <span className="kpi-sub">Sem base no mês anterior</span>
  const up = value >= 0
  const good = goodWhenUp ? up : !up
  return (
    <span className={`trend ${good ? 'good' : 'bad'}`}>
      <Icon name={up ? 'arrowUpRight' : 'arrowDownRight'} size={13} />
      {formatPercent(Math.abs(value), 1)}
      <em>{label}</em>
    </span>
  )
}

function KpiCard({
  label,
  value,
  icon,
  tone,
  negative = false,
  footer,
}: {
  label: string
  value: string
  icon: IconName
  tone: 'income' | 'expense' | 'brand' | 'neutral'
  negative?: boolean
  footer: ReactNode
}) {
  return (
    <div className={`kpi kpi-${tone}`}>
      <div className="kpi-top">
        <span className="kpi-label">{label}</span>
        <span className="kpi-icon">
          <Icon name={icon} size={17} />
        </span>
      </div>
      <strong className={`kpi-value ${negative ? 'negative' : ''}`}>{value}</strong>
      <div className="kpi-footer">{footer}</div>
    </div>
  )
}

export function Dashboard({ month, onNavigate, onNewTransaction, onEditTransaction }: Props) {
  const { state, privacy, resetDemo } = useStore()
  const toast = useToast()
  const summary = summarizeMonth(state.transactions, month)
  const previous = summarizeMonth(state.transactions, addMonths(month, -1))
  const balance = balanceAtEndOfMonth(state.transactions, state.settings.initialBalance, month)
  const breakdown = expenseByGroup(state.transactions, state.groups, month)
  const budgets = budgetStatus(state.transactions, state.groups, month)
  const recent = occurrencesForMonth(state.transactions, month).slice(0, 6)
  const earliest = earliestMonth(state.transactions)
  const chartMonths = lastNMonths(month, 6).filter((item) => !earliest || item >= earliest)
  const chartData = chartMonths.map((item) => {
    const monthSummary = summarizeMonth(state.transactions, item)
    return { month: item, income: monthSummary.income, expense: monthSummary.expense }
  })
  const hasChartData = chartData.some((item) => item.income > 0 || item.expense > 0)
  const firstName = state.settings.name.trim().split(' ')[0]
  const nonPriorityShare =
    summary.expense > 0 ? (summary.nonPriorityExpense / summary.expense) * 100 : 0
  const priorityShare = 100 - nonPriorityShare
  const monthlySaving = summary.net

  return (
    <div className="page-stack">
      {state.transactions.length === 0 && (
        <div className="welcome-card">
          <span className="welcome-icon">
            <Icon name="sparkles" size={24} />
          </span>
          <div className="welcome-text">
            <h2>Bem-vindo ao Fluxo{firstName && !privacy ? `, ${firstName}` : ''}!</h2>
            <p>
              Sua conta está pronta, com grupos de gastos criados. Adicione seu primeiro lançamento
              ou carregue dados de exemplo para explorar todos os recursos.
            </p>
          </div>
          <div className="welcome-actions">
            <Button variant="primary" icon="plus" onClick={onNewTransaction}>
              Adicionar lançamento
            </Button>
            <Button
              variant="ghost"
              icon="sparkles"
              onClick={() => {
                resetDemo()
                toast('Dados de exemplo carregados.')
              }}
            >
              Ver exemplo
            </Button>
          </div>
        </div>
      )}

      <div className={`hero ${monthlySaving >= 0 ? 'hero-positive' : 'hero-negative'}`}>
        <span className="hero-icon">
          <Icon name={monthlySaving >= 0 ? 'sparkles' : 'alert'} size={22} />
        </span>
        <div className="hero-text">
          <span className="hero-eyebrow">
            {firstName && !privacy ? `Olá, ${firstName}` : 'Resumo do mês'} · {monthLabel(month)}
          </span>
          <h2>
            {summary.count === 0
              ? 'Ainda não há movimentações neste mês.'
              : monthlySaving >= 0
                ? `Você fechou o mês com ${formatMoney(monthlySaving)} de sobra.`
                : `As despesas passaram das receitas em ${formatMoney(Math.abs(monthlySaving))}.`}
          </h2>
          <p>
            {summary.count === 0
              ? 'Adicione um lançamento para começar a acompanhar seu mês.'
              : monthlySaving >= 0
                ? `Isso equivale a ${formatPercent(summary.savingRate)} da sua renda. Que tal direcionar parte disso para a previsão?`
                : `Os gastos não prioritários somam ${formatMoney(summary.nonPriorityExpense)}. Veja o que aconteceria se você reduzisse esse valor.`}
          </p>
        </div>
        <Button
          variant="ghost"
          icon={monthlySaving >= 0 ? 'trend' : 'scissors'}
          onClick={() => onNavigate(monthlySaving >= 0 ? 'previsao' : 'lancamentos')}
        >
          {monthlySaving >= 0 ? 'Ver previsão' : 'Revisar gastos'}
        </Button>
      </div>

      <div className="kpi-grid">
        <KpiCard
          label="Receitas do mês"
          value={formatMoney(summary.income)}
          icon="arrowDownRight"
          tone="income"
          footer={<Trend value={trendPercent(summary.income, previous.income)} goodWhenUp />}
        />
        <KpiCard
          label="Despesas do mês"
          value={formatMoney(summary.expense)}
          icon="arrowUpRight"
          tone="expense"
          footer={<Trend value={trendPercent(summary.expense, previous.expense)} goodWhenUp={false} />}
        />
        <KpiCard
          label="Saldo do mês"
          value={formatMoney(summary.net)}
          icon="wallet"
          tone="brand"
          negative={summary.net < 0}
          footer={
            <span className="kpi-sub">
              Taxa de poupança de <strong>{formatPercent(summary.savingRate)}</strong>
            </span>
          }
        />
        <KpiCard
          label="Saldo em conta"
          value={formatMoney(balance)}
          icon="target"
          tone="neutral"
          negative={balance < 0}
          footer={<span className="kpi-sub">Acumulado até {monthShort(month).toLowerCase()}</span>}
        />
      </div>

      <div className="dashboard-grid">
        <Card className="chart-card">
          <CardHead
            title="Receitas x despesas"
            subtitle="Evolução dos últimos meses"
            action={
              <div className="chart-legend">
                <span className="chart-legend-item">
                  <i style={{ background: 'var(--chart-income)' }} />
                  Receitas
                </span>
                <span className="chart-legend-item">
                  <i style={{ background: 'var(--chart-expense)' }} />
                  Despesas
                </span>
              </div>
            }
          />
          {hasChartData ? (
            <div className="chart-wrap">
              <IncomeExpenseChart data={chartData} />
            </div>
          ) : (
            <EmptyState
              icon="trend"
              title="Sem histórico ainda"
              description="Assim que você registrar receitas e despesas, a evolução aparece aqui."
            />
          )}
          <div className="chart-footnote">
            <span>
              <Icon name="info" size={14} />
              Lançamentos fixos mensais são repetidos em todos os meses seguintes.
            </span>
            <strong>
              Saldo do mês: <span className={summary.net < 0 ? 'negative' : 'positive'}>{formatMoney(summary.net)}</span>
            </strong>
          </div>
        </Card>

        <Card className="priority-card">
          <CardHead
            title="Prioritários x não prioritários"
            subtitle={`Despesas de ${monthShort(month).toLowerCase()}`}
          />
          <div className="split-values">
            <div>
              <span className="split-dot split-dot-priority" />
              <p>Prioritários</p>
              <strong>{formatMoney(summary.priorityExpense)}</strong>
              <small>{formatPercent(priorityShare)} das despesas</small>
            </div>
            <div>
              <span className="split-dot split-dot-non" />
              <p>Não prioritários</p>
              <strong>{formatMoney(summary.nonPriorityExpense)}</strong>
              <small>{formatPercent(nonPriorityShare)} das despesas</small>
            </div>
          </div>

          <div className="split-bar" aria-hidden="true">
            <span style={{ width: `${priorityShare}%` }} className="split-bar-priority" />
            <span style={{ width: `${nonPriorityShare}%` }} className="split-bar-non" />
          </div>

          <div className="savings-callout">
            <span className="savings-icon">
              <Icon name="scissors" size={17} />
            </span>
            <div>
              <strong>Cortar 20% dos não prioritários</strong>
              <p>Libera {formatMoney(summary.nonPriorityExpense * 0.2)} por mês para poupar ou investir.</p>
            </div>
          </div>

          <Button variant="soft" icon="trend" onClick={() => onNavigate('previsao')}>
            Simular na previsão
          </Button>
        </Card>
      </div>

      <div className="dashboard-grid-2">
        <Card>
          <CardHead
            title="Gastos por grupo"
            subtitle="Distribuição das despesas do mês"
            action={
              <Button variant="ghost" size="sm" onClick={() => onNavigate('grupos')}>
                Gerenciar
              </Button>
            }
          />
          {breakdown.length > 0 ? (
            <div className="donut-layout">
              <DonutChart
                data={breakdown.map((item) => ({
                  label: item.group.name,
                  value: item.amount,
                  color: item.group.color,
                }))}
                total={summary.expense}
                centerLabel="Despesas"
                centerValue={formatMoney(summary.expense)}
              />
              <div className="legend">
                {breakdown.slice(0, 6).map((item) => (
                  <div className="legend-item" key={item.group.id}>
                    <span className="legend-dot" style={{ background: item.group.color }} />
                    <span className="legend-name">
                      {item.group.emoji} {item.group.name}
                    </span>
                    <span className="legend-value">{formatMoney(item.amount)}</span>
                    <span className="legend-percent">{formatPercent(item.share)}</span>
                  </div>
                ))}
                {breakdown.length > 6 && (
                  <p className="legend-more">
                    + {breakdown.length - 6}{' '}
                    {breakdown.length - 6 === 1 ? 'grupo' : 'grupos'} com gastos
                  </p>
                )}
              </div>
            </div>
          ) : (
            <EmptyState
              icon="pie"
              title="Nenhuma despesa neste mês"
              description="Adicione uma despesa para ver a distribuição por grupo."
            />
          )}
        </Card>

        <Card>
          <CardHead
            title="Orçamentos"
            subtitle="Limite mensal por grupo"
            action={
              <Button variant="ghost" size="sm" onClick={() => onNavigate('grupos')}>
                Ver grupos
              </Button>
            }
          />
          {budgets.length > 0 ? (
            <div className="budget-list">
              {budgets.slice(0, 5).map((item) => (
                <div className="budget-row" key={item.group.id}>
                  <div className="budget-row-head">
                    <span className="budget-name">
                      {item.group.emoji} {item.group.name}
                    </span>
                    <span className={item.over ? 'negative' : ''}>
                      {formatMoney(item.spent)}
                      <em> / {formatMoney(item.budget)}</em>
                    </span>
                  </div>
                  <Progress
                    value={item.spent}
                    max={item.budget}
                    tone={item.over ? 'danger' : item.percent >= 80 ? 'warning' : 'brand'}
                  />
                  <span className={`budget-hint ${item.over ? 'negative' : ''}`}>
                    {item.over
                      ? `Excedeu ${formatMoney(item.spent - item.budget)}`
                      : item.percent >= 90
                        ? `Restam ${formatMoney(item.budget - item.spent)}`
                        : `${formatPercent(100 - item.percent)} do orçamento disponível`}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              icon="target"
              title="Sem orçamentos definidos"
              description="Defina um limite mensal nos grupos para acompanhar o consumo."
              action={
                <Button variant="soft" size="sm" onClick={() => onNavigate('grupos')}>
                  Definir orçamentos
                </Button>
              }
            />
          )}
        </Card>
      </div>

      <Card>
        <CardHead
          title="Últimos lançamentos"
          subtitle={`Movimentações de ${monthLabel(month).toLowerCase()}`}
          action={
            <Button variant="ghost" size="sm" onClick={() => onNavigate('lancamentos')}>
              Ver todos
            </Button>
          }
        />
        {recent.length > 0 ? (
          <div className="tx-list">
            {recent.map(({ tx, date, key }) => {
              const group = state.groups.find((item) => item.id === tx.groupId)
              const isIncome = tx.type === 'income'
              return (
                <button
                  type="button"
                  className="tx-row"
                  key={key}
                  onClick={() => onEditTransaction(tx, key)}
                >
                  <span
                    className="tx-emoji"
                    style={{
                      background: `${group?.color ?? '#64748b'}1f`,
                      color: group?.color ?? '#64748b',
                    }}
                  >
                    {group?.emoji ?? '📦'}
                  </span>
                  <span className="tx-main">
                    <strong>{tx.description}</strong>
                    <small>
                      {group?.name ?? 'Sem grupo'} · {formatDate(date)}
                    </small>
                  </span>
                  <span className="tx-flags">
                    {tx.recurrence === 'monthly' && (
                      <span className="tx-badge">
                        <Icon name="repeat" size={11} /> Mensal
                      </span>
                    )}
                    {tx.type === 'expense' && (
                      <span
                        className={`priority-dot ${
                          tx.priority === 'priority' ? 'priority-dot-priority' : 'priority-dot-non'
                        }`}
                        title={tx.priority === 'priority' ? 'Prioritário' : 'Não prioritário'}
                      />
                    )}
                  </span>
                  <span className={`tx-amount ${isIncome ? 'income' : 'expense'}`}>
                    {isIncome ? '+' : '−'} {formatMoney(tx.amount)}
                  </span>
                </button>
              )
            })}
          </div>
        ) : (
          <EmptyState
            icon="list"
            title="Nenhum lançamento neste mês"
            description="Use o botão “Novo lançamento” para registrar sua primeira movimentação."
          />
        )}
      </Card>
    </div>
  )
}
