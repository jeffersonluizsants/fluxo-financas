import { useId } from 'react'
import { formatCompact, formatMoney } from '../lib/money'
import { monthShort } from '../lib/date'

/* ---------------------------------- Donut ---------------------------------- */

export interface DonutSlice {
  label: string
  value: number
  color: string
}

export function DonutChart({
  data,
  total,
  centerLabel,
  centerValue,
  size = 190,
  thickness = 22,
}: {
  data: DonutSlice[]
  total: number
  centerLabel: string
  centerValue: string
  size?: number
  thickness?: number
}) {
  const radius = 50 - thickness / 2
  const circumference = 2 * Math.PI * radius
  let offset = 0

  const segments = data
    .filter((item) => item.value > 0)
    .map((item) => {
      const length = total > 0 ? (item.value / total) * circumference : 0
      const segment = {
        ...item,
        dash: `${Math.max(length - 1.6, 0)} ${circumference}`,
        offset: -offset,
        percent: total > 0 ? (item.value / total) * 100 : 0,
      }
      offset += length
      return segment
    })

  return (
    <div className="donut-wrap" style={{ width: size, height: size }}>
      <svg viewBox="0 0 100 100" width={size} height={size} aria-hidden="true">
        <circle
          cx="50"
          cy="50"
          r={radius}
          fill="none"
          stroke="var(--surface-3)"
          strokeWidth={thickness}
        />
        <g transform="rotate(-90 50 50)">
          {segments.map((segment) => (
            <circle
              key={segment.label}
              cx="50"
              cy="50"
              r={radius}
              fill="none"
              stroke={segment.color}
              strokeWidth={thickness}
              strokeDasharray={segment.dash}
              strokeDashoffset={segment.offset}
              strokeLinecap="butt"
            >
              <title>{`${segment.label}: ${formatMoney(segment.value)} (${segment.percent.toFixed(0)}%)`}</title>
            </circle>
          ))}
        </g>
      </svg>
      <div className="donut-center">
        <span>{centerLabel}</span>
        <strong>{centerValue}</strong>
      </div>
    </div>
  )
}

/* ----------------------------- Income x Expense ---------------------------- */

export interface MonthBars {
  month: string
  income: number
  expense: number
}

function niceCeil(value: number): number {
  if (value <= 0) return 1000
  const exponent = Math.floor(Math.log10(value))
  const base = Math.pow(10, exponent)
  const normalized = value / base
  const steps = [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]
  const multiplier = steps.find((step) => normalized <= step) ?? 10
  return multiplier * base
}

export function IncomeExpenseChart({ data }: { data: MonthBars[] }) {
  const width = 720
  const height = 260
  const padLeft = 56
  const padRight = 14
  const padTop = 18
  const padBottom = 32
  const plotW = width - padLeft - padRight
  const plotH = height - padTop - padBottom
  const maxValue = niceCeil(Math.max(...data.map((d) => Math.max(d.income, d.expense)), 0) * 1.08)
  const ticks = [0, 0.25, 0.5, 0.75, 1]
  const groupWidth = plotW / Math.max(data.length, 1)
  const barWidth = Math.min(18, groupWidth * 0.26)

  return (
    <svg
      className="chart-svg"
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label="Receitas e despesas por mês"
    >
      {ticks.map((tick) => {
        const y = padTop + plotH - tick * plotH
        return (
          <g key={tick}>
            <line
              x1={padLeft}
              x2={width - padRight}
              y1={y}
              y2={y}
              stroke="var(--chart-grid)"
              strokeDasharray={tick === 0 ? undefined : '3 5'}
            />
            <text x={padLeft - 10} y={y + 3.5} textAnchor="end" className="chart-tick">
              {formatCompact(maxValue * tick)}
            </text>
          </g>
        )
      })}

      {data.map((item, index) => {
        const center = padLeft + groupWidth * index + groupWidth / 2
        const incomeHeight = (item.income / maxValue) * plotH
        const expenseHeight = (item.expense / maxValue) * plotH
        return (
          <g key={item.month}>
            {item.income > 0 && (
              <rect
                x={center - barWidth - 2}
                y={padTop + plotH - incomeHeight}
                width={barWidth}
                height={incomeHeight}
                rx={4}
                fill="var(--chart-income)"
              >
                <title>{`${monthShort(item.month)} · Receitas: ${formatMoney(item.income)}`}</title>
              </rect>
            )}
            {item.expense > 0 && (
              <rect
                x={center + 2}
                y={padTop + plotH - expenseHeight}
                width={barWidth}
                height={expenseHeight}
                rx={4}
                fill="var(--chart-expense)"
              >
                <title>{`${monthShort(item.month)} · Despesas: ${formatMoney(item.expense)}`}</title>
              </rect>
            )}
            <text x={center} y={height - 10} textAnchor="middle" className="chart-tick">
              {monthShort(item.month)}
            </text>
          </g>
        )
      })}
    </svg>
  )
}

/* ------------------------------- Balance area ------------------------------ */

export interface BalancePoint {
  label: string
  fullLabel: string
  value: number
}

export function BalanceChart({ points }: { points: BalancePoint[] }) {
  const gradientId = useId().replace(/:/g, '')
  const width = 720
  const height = 300
  const padLeft = 64
  const padRight = 18
  const padTop = 24
  const padBottom = 36
  const plotW = width - padLeft - padRight
  const plotH = height - padTop - padBottom

  const values = points.map((point) => point.value)
  const rawMin = Math.min(0, ...values)
  const rawMax = Math.max(0, ...values)
  const span = rawMax - rawMin || 1
  const low = rawMin < 0 ? rawMin - span * 0.1 : 0
  const high = rawMax + span * 0.1
  const range = high - low || 1

  const xOf = (index: number) =>
    padLeft + (points.length <= 1 ? plotW / 2 : (index / (points.length - 1)) * plotW)
  const yOf = (value: number) => padTop + ((high - value) / range) * plotH
  const zeroY = yOf(0)
  const minIndex = values.reduce((best, value, index) => (value < values[best] ? index : best), 0)

  const linePath = points
    .map((point, index) => `${index === 0 ? 'M' : 'L'} ${xOf(index).toFixed(2)} ${yOf(point.value).toFixed(2)}`)
    .join(' ')
  const areaPath = `${linePath} L ${xOf(points.length - 1).toFixed(2)} ${zeroY.toFixed(2)} L ${xOf(0).toFixed(2)} ${zeroY.toFixed(2)} Z`

  const ticks = [0, 0.25, 0.5, 0.75, 1]
  const labelStep = Math.max(1, Math.ceil(points.length / 7))

  return (
    <svg
      className="chart-svg"
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label="Evolução do saldo projetado"
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--chart-line)" stopOpacity="0.32" />
          <stop offset="100%" stopColor="var(--chart-line)" stopOpacity="0.02" />
        </linearGradient>
      </defs>

      {ticks.map((tick) => {
        const value = low + range * tick
        const y = yOf(value)
        return (
          <g key={tick}>
            <line
              x1={padLeft}
              x2={width - padRight}
              y1={y}
              y2={y}
              stroke="var(--chart-grid)"
              strokeDasharray="3 5"
            />
            <text x={padLeft - 10} y={y + 3.5} textAnchor="end" className="chart-tick">
              {formatCompact(value)}
            </text>
          </g>
        )
      })}

      <line
        x1={padLeft}
        x2={width - padRight}
        y1={zeroY}
        y2={zeroY}
        stroke="var(--border-strong)"
        strokeWidth={1}
      />

      <path d={areaPath} fill={`url(#${gradientId})`} />
      <path
        d={linePath}
        fill="none"
        stroke="var(--chart-line)"
        strokeWidth={2.6}
        strokeLinejoin="round"
        strokeLinecap="round"
      />

      {points.map((point, index) => {
        const showLabel = index % labelStep === 0 || index === points.length - 1
        const isMin = index === minIndex
        return (
          <g key={`${point.fullLabel}-${index}`}>
            <circle
              cx={xOf(index)}
              cy={yOf(point.value)}
              r={isMin ? 5 : 3.4}
              fill={isMin ? 'var(--danger)' : 'var(--surface)'}
              stroke={isMin ? 'var(--danger)' : 'var(--chart-line)'}
              strokeWidth={2}
            >
              <title>{`${point.fullLabel}: ${formatMoney(point.value)}`}</title>
            </circle>
            {showLabel && (
              <text x={xOf(index)} y={height - 12} textAnchor="middle" className="chart-tick">
                {point.label}
              </text>
            )}
          </g>
        )
      })}
    </svg>
  )
}
