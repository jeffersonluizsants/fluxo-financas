import { useMemo, useState } from 'react'
import type { Investment } from '../types'
import { useStore } from '../store'
import { useConfirm, useToast } from '../components/feedback'
import { InvestmentForm } from '../components/InvestmentForm'
import {
  Button,
  Card,
  CardHead,
  EmptyState,
  Field,
  IconButton,
  Input,
  Segmented,
  Select,
} from '../components/ui'
import { Icon } from '../components/Icon'
import { formatFullDate } from '../lib/date'
import {
  formatMoney,
  formatPercent,
  formatSignedMoney,
  parseAmount,
} from '../lib/money'
import {
  compoundInterest,
  fixedIncome,
  investmentTypeLabel,
  retirementPlan,
} from '../lib/investments'

type CalculatorTab = 'compound' | 'fixed' | 'retirement'
type FixedIncomeMode = 'taxed' | 'exempt'

function parseNumber(value: string): number {
  return parseAmount(value) ?? 0
}

function moneyOrDash(value: number): string {
  return Number.isFinite(value) ? formatMoney(value) : '—'
}

function ResultRow({
  label,
  value,
  tone,
}: {
  label: string
  value: string
  tone?: 'positive' | 'negative'
}) {
  return (
    <div className="calc-result-row">
      <span>{label}</span>
      <strong className={tone}>{value}</strong>
    </div>
  )
}

export function Investments() {
  const { state, deleteInvestment } = useStore()
  const confirm = useConfirm()
  const toast = useToast()
  const [form, setForm] = useState<{ investment?: Investment } | null>(null)
  const [calcTab, setCalcTab] = useState<CalculatorTab>('compound')

  const [compoundInitial, setCompoundInitial] = useState('1000')
  const [compoundMonthly, setCompoundMonthly] = useState('500')
  const [compoundRate, setCompoundRate] = useState('10')
  const [compoundYears, setCompoundYears] = useState('10')

  const [fixedAmount, setFixedAmount] = useState('10000')
  const [fixedRate, setFixedRate] = useState('12')
  const [fixedMonths, setFixedMonths] = useState('24')
  const [fixedMode, setFixedMode] = useState<FixedIncomeMode>('taxed')

  const [retireIncome, setRetireIncome] = useState('5000')
  const [retireRate, setRetireRate] = useState('8')
  const [retireCurrent, setRetireCurrent] = useState('0')
  const [retireYears, setRetireYears] = useState('20')

  const investments = state.investments
  const totalInvested = investments.reduce((sum, item) => sum + item.invested, 0)
  const totalCurrent = investments.reduce((sum, item) => sum + item.current, 0)
  const profit = totalCurrent - totalInvested
  const returnPercent = totalInvested > 0 ? (profit / totalInvested) * 100 : 0

  const compound = useMemo(
    () =>
      compoundInterest(
        parseNumber(compoundInitial),
        parseNumber(compoundMonthly),
        parseNumber(compoundRate),
        Math.round(parseNumber(compoundYears) * 12),
      ),
    [compoundInitial, compoundMonthly, compoundRate, compoundYears],
  )

  const fixed = useMemo(
    () =>
      fixedIncome(
        parseNumber(fixedAmount),
        parseNumber(fixedRate),
        Math.round(parseNumber(fixedMonths)),
        fixedMode === 'exempt',
      ),
    [fixedAmount, fixedRate, fixedMonths, fixedMode],
  )

  const retirement = useMemo(
    () =>
      retirementPlan(
        parseNumber(retireIncome),
        parseNumber(retireRate),
        parseNumber(retireCurrent),
        Math.round(parseNumber(retireYears) * 12),
      ),
    [retireIncome, retireRate, retireCurrent, retireYears],
  )

  const handleDelete = async (investment: Investment) => {
    const ok = await confirm({
      title: 'Excluir investimento?',
      message: `"${investment.name}" será removido da sua carteira. Essa ação não altera seus lançamentos.`,
      confirmLabel: 'Excluir',
      tone: 'danger',
    })
    if (!ok) return
    deleteInvestment(investment.id)
    toast('Investimento excluído.', 'info')
  }

  return (
    <div className="page-stack investments-page">
      <div className="summary-strip investments-summary">
        <div className="summary-item">
          <span>Investimentos</span>
          <strong>{investments.length}</strong>
        </div>
        <div className="summary-item">
          <span>Total aplicado</span>
          <strong>{formatMoney(totalInvested)}</strong>
        </div>
        <div className="summary-item">
          <span>Valor atual</span>
          <strong>{formatMoney(totalCurrent)}</strong>
        </div>
        <div className="summary-item">
          <span>Resultado</span>
          <strong className={profit >= 0 ? 'positive' : 'negative'}>
            {formatSignedMoney(profit)}
          </strong>
        </div>
        <div className="summary-item">
          <span>Rentabilidade</span>
          <strong className={returnPercent >= 0 ? 'positive' : 'negative'}>
            {returnPercent >= 0 ? '+' : ''}
            {formatPercent(returnPercent, 1)}
          </strong>
        </div>
      </div>

      <div className="investments-layout">
        <Card className="investments-card">
          <CardHead
            title="Minha carteira"
            subtitle="Acompanhe cada aporte e o valor atual dos seus investimentos."
            icon="wallet"
            action={
              <Button variant="primary" icon="plus" onClick={() => setForm({})}>
                Novo investimento
              </Button>
            }
          />

          {investments.length === 0 ? (
            <EmptyState
              icon="investments"
              title="Sua carteira está vazia"
              description="Cadastre seus investimentos para acompanhar o valor aplicado, a evolução e a rentabilidade de cada posição."
              action={
                <Button variant="primary" icon="plus" onClick={() => setForm({})}>
                  Cadastrar primeiro investimento
                </Button>
              }
            />
          ) : (
            <div className="investment-list">
              {investments.map((investment) => {
                const result = investment.current - investment.invested
                const percent =
                  investment.invested > 0 ? (result / investment.invested) * 100 : 0
                return (
                  <article className="investment-row" key={investment.id}>
                    <span className="investment-icon">
                      <Icon name="investments" size={18} />
                    </span>
                    <div className="investment-main">
                      <strong>{investment.name}</strong>
                      <small>
                        {investmentTypeLabel(investment.type)}
                        {investment.institution ? ` · ${investment.institution}` : ''} · desde{' '}
                        {formatFullDate(investment.date)}
                      </small>
                      {investment.notes && <em>{investment.notes}</em>}
                    </div>
                    <div className="investment-values">
                      <div>
                        <span>Aplicado</span>
                        <strong>{formatMoney(investment.invested)}</strong>
                      </div>
                      <div>
                        <span>Valor atual</span>
                        <strong>{formatMoney(investment.current)}</strong>
                      </div>
                      <div>
                        <span>Rentabilidade</span>
                        <strong className={result >= 0 ? 'positive' : 'negative'}>
                          {formatSignedMoney(result)}
                          <em>
                            {result >= 0 ? '+' : ''}
                            {formatPercent(percent, 1)}
                          </em>
                        </strong>
                      </div>
                    </div>
                    <div className="investment-actions">
                      <IconButton
                        icon="edit"
                        label="Editar investimento"
                        onClick={() => setForm({ investment })}
                      />
                      <IconButton
                        icon="trash"
                        label="Excluir investimento"
                        tone="danger"
                        onClick={() => void handleDelete(investment)}
                      />
                    </div>
                  </article>
                )
              })}
            </div>
          )}
        </Card>

        <Card className="calculator-card">
          <CardHead
            title="Calculadoras de investimento"
            subtitle="Simule juros compostos, renda fixa e renda passiva."
            icon="calculator"
          />

          <Segmented
            value={calcTab}
            ariaLabel="Calculadora de investimento"
            options={[
              { value: 'compound', label: 'Juros compostos' },
              { value: 'fixed', label: 'Renda fixa' },
              { value: 'retirement', label: 'Renda passiva' },
            ]}
            onChange={setCalcTab}
            className="segmented-full calc-tabs"
          />

          {calcTab === 'compound' && (
            <div className="calc-body">
              <div className="calc-grid">
                <Field label="Valor inicial" htmlFor="calc-compound-initial">
                  <div className="money-input">
                    <span>R$</span>
                    <input
                      id="calc-compound-initial"
                      value={compoundInitial}
                      onChange={(event) => setCompoundInitial(event.target.value)}
                      inputMode="decimal"
                      placeholder="0,00"
                    />
                  </div>
                </Field>
                <Field label="Aporte mensal" htmlFor="calc-compound-monthly">
                  <div className="money-input">
                    <span>R$</span>
                    <input
                      id="calc-compound-monthly"
                      value={compoundMonthly}
                      onChange={(event) => setCompoundMonthly(event.target.value)}
                      inputMode="decimal"
                      placeholder="0,00"
                    />
                  </div>
                </Field>
                <Field label="Taxa anual" htmlFor="calc-compound-rate">
                  <div className="money-input">
                    <input
                      id="calc-compound-rate"
                      value={compoundRate}
                      onChange={(event) => setCompoundRate(event.target.value)}
                      inputMode="decimal"
                      placeholder="10"
                    />
                    <span>%</span>
                  </div>
                </Field>
                <Field label="Prazo em anos" htmlFor="calc-compound-years">
                  <Input
                    id="calc-compound-years"
                    value={compoundYears}
                    onChange={(event) => setCompoundYears(event.target.value)}
                    inputMode="decimal"
                    placeholder="10"
                  />
                </Field>
              </div>

              <div className="calc-results">
                <div className="calc-highlight">
                  <span>Montante final estimado</span>
                  <strong>{formatMoney(compound.finalValue)}</strong>
                  <small>
                    Taxa mensal equivalente de {formatPercent(compound.monthlyRate * 100, 2)}
                  </small>
                </div>
                <ResultRow label="Total investido" value={formatMoney(compound.totalInvested)} />
                <ResultRow
                  label="Juros acumulados"
                  value={formatMoney(compound.interest)}
                  tone={compound.interest >= 0 ? 'positive' : 'negative'}
                />
              </div>
            </div>
          )}

          {calcTab === 'fixed' && (
            <div className="calc-body">
              <div className="calc-grid">
                <Field label="Valor aplicado" htmlFor="calc-fixed-amount">
                  <div className="money-input">
                    <span>R$</span>
                    <input
                      id="calc-fixed-amount"
                      value={fixedAmount}
                      onChange={(event) => setFixedAmount(event.target.value)}
                      inputMode="decimal"
                      placeholder="0,00"
                    />
                  </div>
                </Field>
                <Field label="Taxa anual" htmlFor="calc-fixed-rate">
                  <div className="money-input">
                    <input
                      id="calc-fixed-rate"
                      value={fixedRate}
                      onChange={(event) => setFixedRate(event.target.value)}
                      inputMode="decimal"
                      placeholder="12"
                    />
                    <span>%</span>
                  </div>
                </Field>
                <Field label="Prazo em meses" htmlFor="calc-fixed-months">
                  <Input
                    id="calc-fixed-months"
                    value={fixedMonths}
                    onChange={(event) => setFixedMonths(event.target.value)}
                    inputMode="decimal"
                    placeholder="24"
                  />
                </Field>
                <Field label="Tributação" htmlFor="calc-fixed-mode">
                  <Select
                    id="calc-fixed-mode"
                    value={fixedMode}
                    onChange={(event) => setFixedMode(event.target.value as FixedIncomeMode)}
                  >
                    <option value="taxed">CDB / Tesouro (com IR)</option>
                    <option value="exempt">LCI / LCA / Poupança (isento)</option>
                  </Select>
                </Field>
              </div>

              <div className="calc-results">
                <div className="calc-highlight">
                  <span>Valor líquido estimado</span>
                  <strong>{formatMoney(fixed.netValue)}</strong>
                  <small>
                    Rentabilidade líquida de {formatPercent(fixed.netReturn, 2)} no período
                  </small>
                </div>
                <ResultRow label="Rendimento bruto" value={formatMoney(fixed.grossValue)} />
                <ResultRow label="IR estimado" value={formatMoney(fixed.tax)} />
                <ResultRow
                  label="Alíquota de IR"
                  value={fixed.taxRate === 0 ? 'Isento' : formatPercent(fixed.taxRate, 1)}
                />
                <ResultRow
                  label="Rentabilidade bruta"
                  value={formatPercent(fixed.grossReturn, 2)}
                  tone={fixed.grossReturn >= 0 ? 'positive' : 'negative'}
                />
              </div>
            </div>
          )}

          {calcTab === 'retirement' && (
            <div className="calc-body">
              <div className="calc-grid">
                <Field label="Renda mensal desejada" htmlFor="calc-retire-income">
                  <div className="money-input">
                    <span>R$</span>
                    <input
                      id="calc-retire-income"
                      value={retireIncome}
                      onChange={(event) => setRetireIncome(event.target.value)}
                      inputMode="decimal"
                      placeholder="0,00"
                    />
                  </div>
                </Field>
                <Field label="Taxa anual esperada" htmlFor="calc-retire-rate">
                  <div className="money-input">
                    <input
                      id="calc-retire-rate"
                      value={retireRate}
                      onChange={(event) => setRetireRate(event.target.value)}
                      inputMode="decimal"
                      placeholder="8"
                    />
                    <span>%</span>
                  </div>
                </Field>
                <Field label="Capital atual" htmlFor="calc-retire-current">
                  <div className="money-input">
                    <span>R$</span>
                    <input
                      id="calc-retire-current"
                      value={retireCurrent}
                      onChange={(event) => setRetireCurrent(event.target.value)}
                      inputMode="decimal"
                      placeholder="0,00"
                    />
                  </div>
                </Field>
                <Field label="Prazo em anos" htmlFor="calc-retire-years">
                  <Input
                    id="calc-retire-years"
                    value={retireYears}
                    onChange={(event) => setRetireYears(event.target.value)}
                    inputMode="decimal"
                    placeholder="20"
                  />
                </Field>
              </div>

              <div className="calc-results">
                <div className="calc-highlight">
                  <span>Aporte mensal necessário</span>
                  <strong>{moneyOrDash(retirement.monthlyContribution)}</strong>
                  <small>
                    Para gerar {formatMoney(parseNumber(retireIncome))} por mês de renda passiva
                  </small>
                </div>
                <ResultRow
                  label="Capital necessário"
                  value={moneyOrDash(retirement.requiredCapital)}
                />
                <ResultRow
                  label="Capital atual projetado"
                  value={formatMoney(retirement.futureValueCurrent)}
                />
                <ResultRow label="Total aportado" value={formatMoney(retirement.totalContributed)} />
                <ResultRow
                  label="Juros embutidos"
                  value={formatMoney(retirement.interest)}
                  tone={retirement.interest >= 0 ? 'positive' : 'negative'}
                />
              </div>
            </div>
          )}

          <p className="calc-note">
            Simulações estimativas. A renda fixa considera IR regressivo sobre o lucro, sem IOF ou
            taxas. Rentabilidade passada não garante rentabilidade futura.
          </p>
        </Card>
      </div>

      {form && (
        <InvestmentForm
          investment={form.investment}
          onClose={() => setForm(null)}
        />
      )}
    </div>
  )
}
