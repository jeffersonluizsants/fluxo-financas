import { useState } from 'react'
import type { Route } from '../types'
import { useStore } from '../store'
import { buildForecast } from '../lib/forecast'
import { addMonths, currentMonth, monthLabel, monthShortYear } from '../lib/date'
import { formatMoney, formatPercent } from '../lib/money'
import { BalanceChart } from '../components/charts'
import { Button, Card, CardHead, Segmented } from '../components/ui'
import { Icon, type IconName } from '../components/Icon'

interface Props {
  onNavigate: (route: Route) => void
}

function Slider({
  label,
  value,
  min,
  max,
  step,
  suffix,
  onChange,
}: {
  label: string
  value: number
  min: number
  max: number
  step: number
  suffix: string
  onChange: (value: number) => void
}) {
  return (
    <div className="scenario-field">
      <div className="scenario-label">
        <span>{label}</span>
        <strong>
          {value.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}
          {suffix}
        </strong>
      </div>
      <input
        type="range"
        className="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        aria-label={label}
      />
      <div className="range-scale">
        <span>
          {min}
          {suffix}
        </span>
        <span>
          {max}
          {suffix}
        </span>
      </div>
    </div>
  )
}

interface Insight {
  tone: 'success' | 'warning' | 'info'
  icon: IconName
  title: string
  text: string
}

export function Forecast({ onNavigate }: Props) {
  const { state } = useStore()
  const [horizon, setHorizon] = useState(12)
  const [cut, setCut] = useState(20)
  const [inflation, setInflation] = useState(0.2)
  const [growth, setGrowth] = useState(0.3)

  const startMonth = addMonths(currentMonth(), 1)
  const options = {
    startMonth,
    months: horizon,
    cutNonPriority: cut,
    incomeGrowth: growth,
    inflation,
  }
  const result = buildForecast(state.transactions, state.settings.initialBalance, options)
  const baseline = buildForecast(state.transactions, state.settings.initialBalance, {
    ...options,
    cutNonPriority: 0,
  })
  const difference = result.endBalance - baseline.endBalance

  const points = [
    {
      label: monthShortYear(addMonths(startMonth, -1)),
      fullLabel: `${monthLabel(addMonths(startMonth, -1))} (saldo inicial)`,
      value: result.balanceStart,
    },
    ...result.rows.map((row) => ({
      label: monthShortYear(row.month),
      fullLabel: monthLabel(row.month),
      value: row.balance,
    })),
  ]

  const lastMonth = result.rows[result.rows.length - 1]?.month ?? startMonth
  const totalFixed = result.rows.reduce((sum, row) => sum + row.fixedExpense, 0)
  const totalVariable = result.rows.reduce((sum, row) => sum + row.variableExpense, 0)
  const nonPriorityShare =
    baseline.totalExpense > 0 ? (result.nonPriorityTotal / baseline.totalExpense) * 100 : 0

  const insights: Insight[] = []
  if (result.negativeMonths.length > 0) {
    const names = result.negativeMonths.slice(0, 3).map(monthLabel).join(', ')
    insights.push({
      tone: 'warning',
      icon: 'alert',
      title: 'Saldo negativo no horizonte',
      text: `A projeção fica negativa em ${names}${
        result.negativeMonths.length > 3 ? ` e mais ${result.negativeMonths.length - 3} mês(es)` : ''
      }. Reduza gastos não prioritários ou aumente a renda para ajustar o cenário.`,
    })
  }
  if (result.endBalance >= result.balanceStart) {
    insights.push({
      tone: 'success',
      icon: 'trend',
      title: 'Saldo em crescimento',
      text: `Seu saldo projetado cresce ${formatMoney(result.endBalance - result.balanceStart)} até ${monthLabel(lastMonth).toLowerCase()}.`,
    })
  } else {
    insights.push({
      tone: 'info',
      icon: 'arrowDownRight',
      title: 'Saldo em queda',
      text: `Seu saldo projetado cai ${formatMoney(Math.abs(result.endBalance - result.balanceStart))} no período. As despesas superam as receitas em alguns meses.`,
    })
  }
  if (cut > 0 && result.savings > 0) {
    insights.push({
      tone: 'success',
      icon: 'scissors',
      title: `Corte de ${cut}% nos não prioritários`,
      text: `Esse ajuste preserva ${formatMoney(result.savings)} ao longo do período — ${formatMoney(difference)} a mais no saldo final em relação a não cortar nada.`,
    })
  }
  if (result.nonPriorityTotal > 0) {
    insights.push({
      tone: 'info',
      icon: 'pie',
      title: 'Peso dos gastos não prioritários',
      text: `Eles representam ${formatPercent(nonPriorityShare)} das despesas do período, somando ${formatMoney(result.nonPriorityTotal)} antes do corte.`,
    })
  }
  if (result.avgNet < 0) {
    insights.push({
      tone: 'warning',
      icon: 'alert',
      title: 'Sobra média negativa',
      text: `Em média, o cenário fecha ${formatMoney(Math.abs(result.avgNet))} no vermelho por mês.`,
    })
  }

  const resetScenario = () => {
    setHorizon(12)
    setCut(20)
    setInflation(0.2)
    setGrowth(0.3)
  }

  return (
    <div className="page-stack">
      {state.transactions.length === 0 && (
        <div className="notice notice-info">
          <Icon name="info" size={16} />
          <p>
            Você ainda não tem lançamentos. A previsão usa a média dos últimos meses e os lançamentos
            fixos — adicione dados para torná-la mais precisa.{' '}
            <button type="button" className="link-btn" onClick={() => onNavigate('lancamentos')}>
              Ir para lançamentos
            </button>
          </p>
        </div>
      )}

      {result.negativeMonths.length > 0 && (
        <div className="notice notice-warn">
          <Icon name="alert" size={16} />
          <p>
            <strong>Atenção:</strong> o saldo projetado fica negativo em{' '}
            {result.negativeMonths.length} mês(es). Ajuste o cenário ao lado para encontrar um caminho
            mais seguro.
          </p>
        </div>
      )}

      <div className="kpi-grid">
        <div className="kpi kpi-brand">
          <div className="kpi-top">
            <span className="kpi-label">Saldo ao fim do período</span>
            <span className="kpi-icon">
              <Icon name="wallet" size={17} />
            </span>
          </div>
          <strong className={`kpi-value ${result.endBalance < 0 ? 'negative' : ''}`}>
            {formatMoney(result.endBalance)}
          </strong>
          <span className="kpi-sub">
            em {monthLabel(lastMonth).toLowerCase()}
          </span>
        </div>

        <div className="kpi kpi-income">
          <div className="kpi-top">
            <span className="kpi-label">Sobra média mensal</span>
            <span className="kpi-icon">
              <Icon name="trend" size={17} />
            </span>
          </div>
          <strong className={`kpi-value ${result.avgNet < 0 ? 'negative' : ''}`}>
            {formatMoney(result.avgNet)}
          </strong>
          <span className="kpi-sub">média dos {horizon} meses projetados</span>
        </div>

        <div className={`kpi ${result.minBalance.balance < 0 ? 'kpi-expense' : 'kpi-neutral'}`}>
          <div className="kpi-top">
            <span className="kpi-label">Menor saldo</span>
            <span className="kpi-icon">
              <Icon name="target" size={17} />
            </span>
          </div>
          <strong className={`kpi-value ${result.minBalance.balance < 0 ? 'negative' : ''}`}>
            {formatMoney(result.minBalance.balance)}
          </strong>
          <span className="kpi-sub">em {monthLabel(result.minBalance.month).toLowerCase()}</span>
        </div>

        <div className="kpi kpi-neutral">
          <div className="kpi-top">
            <span className="kpi-label">Economia com corte</span>
            <span className="kpi-icon">
              <Icon name="scissors" size={17} />
            </span>
          </div>
          <strong className="kpi-value">{formatMoney(result.savings)}</strong>
          <span className="kpi-sub">
            {cut > 0 ? `cortando ${cut}% dos não prioritários` : 'aumente o corte para simular'}
          </span>
        </div>
      </div>

      <div className="forecast-grid">
        <Card className="forecast-chart-card">
          <CardHead
            title="Saldo projetado"
            subtitle={`Saldo inicial de ${formatMoney(result.balanceStart)} em ${monthLabel(addMonths(startMonth, -1)).toLowerCase()}`}
            action={
              <div className="chart-legend">
                <span className="chart-legend-item">
                  <i style={{ background: 'var(--chart-line)' }} />
                  Saldo acumulado
                </span>
              </div>
            }
          />
          <div className="chart-wrap">
            <BalanceChart points={points} />
          </div>
          <div className="chart-footnote">
            <span>
              <Icon name="info" size={14} />
              Ponto destacado em vermelho indica o menor saldo do período.
            </span>
            <strong>
              Variação: <span className={difference >= 0 ? 'positive' : 'negative'}>{formatMoney(difference)}</span> vs. sem corte
            </strong>
          </div>
        </Card>

        <Card className="scenario-card">
          <CardHead
            title="Cenário"
            subtitle="Ajuste as premissas da simulação"
            icon="settings"
            action={
              <Button variant="ghost" size="sm" onClick={resetScenario}>
                Restaurar
              </Button>
            }
          />
          <div className="scenario-controls">
            <div className="scenario-field">
              <div className="scenario-label">
                <span>Horizonte</span>
                <strong>{horizon} meses</strong>
              </div>
              <Segmented
                value={String(horizon)}
                ariaLabel="Horizonte da previsão"
                options={[
                  { value: '6', label: '6m' },
                  { value: '12', label: '12m' },
                  { value: '24', label: '24m' },
                ]}
                onChange={(value) => setHorizon(Number(value))}
                className="segmented-full"
              />
            </div>

            <Slider
              label="Corte em não prioritários"
              value={cut}
              min={0}
              max={100}
              step={5}
              suffix="%"
              onChange={setCut}
            />
            <Slider
              label="Inflação mensal"
              value={inflation}
              min={0}
              max={2}
              step={0.1}
              suffix="%"
              onChange={setInflation}
            />
            <Slider
              label="Crescimento da renda"
              value={growth}
              min={0}
              max={3}
              step={0.1}
              suffix="%"
              onChange={setGrowth}
            />
          </div>
          <div className="scenario-note">
            <Icon name="info" size={15} />
            <p>
              O corte é aplicado aos gastos não prioritários fixos e variáveis. A inflação incide sobre
              as despesas e o crescimento sobre as receitas, mês a mês.
            </p>
          </div>
        </Card>
      </div>

      <div className="forecast-lower">
        <Card>
          <CardHead
            title="Premissas do cálculo"
            subtitle="Médias dos últimos 3 meses e lançamentos fixos"
            icon="info"
          />
          <div className="assumption-grid">
            <div>
              <span>Renda fixa mensal</span>
              <strong>{formatMoney(result.averages.recurringIncome)}</strong>
            </div>
            <div>
              <span>Renda variável (média)</span>
              <strong>{formatMoney(result.averages.variableIncome)}</strong>
            </div>
            <div>
              <span>Despesas fixas</span>
              <strong>{formatMoney(result.averages.fixedExpense)}</strong>
            </div>
            <div>
              <span>Variáveis prioritárias</span>
              <strong>{formatMoney(result.averages.variablePriorityExpense)}</strong>
            </div>
            <div>
              <span>Variáveis não prioritárias</span>
              <strong>{formatMoney(result.averages.variableNonPriorityExpense)}</strong>
            </div>
            <div>
              <span>Saldo inicial do período</span>
              <strong>{formatMoney(result.balanceStart)}</strong>
            </div>
          </div>
          <p className="assumption-note">
            Lançamentos únicos já agendados para os próximos meses também entram na projeção, sem
            inflação ou crescimento.
          </p>
        </Card>

        <Card>
          <CardHead title="Insights" subtitle="O que este cenário mostra" icon="sparkles" />
          <div className="insight-list">
            {insights.map((insight) => (
              <div key={insight.title} className={`insight insight-${insight.tone}`}>
                <span className="insight-icon">
                  <Icon name={insight.icon} size={16} />
                </span>
                <div>
                  <strong>{insight.title}</strong>
                  <p>{insight.text}</p>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <Card className="table-card">
        <CardHead
          title="Projeção mês a mês"
          subtitle={`${horizon} meses a partir de ${monthLabel(startMonth).toLowerCase()}`}
        />
        <div className="table-wrap">
          <table className="table forecast-table">
            <thead>
              <tr>
                <th>Mês</th>
                <th className="num">Receitas</th>
                <th className="num">Desp. fixas</th>
                <th className="num">Desp. variáveis</th>
                <th className="num">Saldo do mês</th>
                <th className="num">Saldo acumulado</th>
              </tr>
            </thead>
            <tbody>
              {result.rows.map((row) => (
                <tr key={row.month}>
                  <td className="nowrap">{monthShortYear(row.month)}</td>
                  <td className="num">{formatMoney(row.income)}</td>
                  <td className="num muted">{formatMoney(row.fixedExpense)}</td>
                  <td className="num muted">{formatMoney(row.variableExpense)}</td>
                  <td className={`num ${row.net < 0 ? 'negative' : 'positive'}`}>
                    {formatMoney(row.net)}
                  </td>
                  <td className={`num strong ${row.balance < 0 ? 'negative' : ''}`}>
                    {formatMoney(row.balance)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td>Total</td>
                <td className="num">{formatMoney(result.totalIncome)}</td>
                <td className="num">{formatMoney(totalFixed)}</td>
                <td className="num">{formatMoney(totalVariable)}</td>
                <td className={`num ${result.totalIncome - result.totalExpense < 0 ? 'negative' : 'positive'}`}>
                  {formatMoney(result.totalIncome - result.totalExpense)}
                </td>
                <td className={`num strong ${result.endBalance < 0 ? 'negative' : ''}`}>
                  {formatMoney(result.endBalance)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </Card>
    </div>
  )
}
