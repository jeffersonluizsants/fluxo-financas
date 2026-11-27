const brl = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
})

const numberBR = new Intl.NumberFormat('pt-BR', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

const MASK = '••••••'

let hidden = false

/** Liga/desliga o modo privacidade para todos os valores monetários da interface. */
export function setMoneyHidden(value: boolean) {
  hidden = value
}

export function isMoneyHidden(): boolean {
  return hidden
}

export function formatMoney(value: number): string {
  return hidden ? MASK : brl.format(value)
}

export function formatMoneyAbs(value: number): string {
  return hidden ? MASK : brl.format(Math.abs(value))
}

export function formatSignedMoney(value: number): string {
  return hidden ? MASK : `${value >= 0 ? '+' : '−'} ${formatMoneyAbs(value)}`
}

export function formatNumber(value: number): string {
  return numberBR.format(value)
}

/** Formato curto para eixos de gráfico: 1,2 mil / 3,4 mi */
export function formatCompact(value: number): string {
  if (hidden) return '•••'
  const abs = Math.abs(value)
  const sign = value < 0 ? '−' : ''
  if (abs >= 1_000_000) {
    return `${sign}${(abs / 1_000_000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mi`
  }
  if (abs >= 1_000) {
    return `${sign}${(abs / 1_000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mil`
  }
  return `${sign}${Math.round(abs).toLocaleString('pt-BR')}`
}

export function formatPercent(value: number, digits = 0): string {
  const safe = Number.isFinite(value) ? value : 0
  return `${safe.toLocaleString('pt-BR', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })}%`
}

/** Aceita "1.234,56", "1234,56", "1234.56" e "R$ 1.234,56". */
export function parseAmount(raw: string): number | null {
  if (!raw) return null
  let s = raw.replace(/[R$\s]/g, '')
  if (!s) return null
  if (s.includes(',')) {
    s = s.replace(/\./g, '').replace(',', '.')
  } else if (/^\d{1,3}(\.\d{3})+$/.test(s)) {
    s = s.replace(/\./g, '')
  }
  const n = Number(s)
  return Number.isFinite(n) ? n : null
}

export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100
}
