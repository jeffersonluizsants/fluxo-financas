const MONTHS_SHORT = [
  'jan',
  'fev',
  'mar',
  'abr',
  'mai',
  'jun',
  'jul',
  'ago',
  'set',
  'out',
  'nov',
  'dez',
]

const MONTHS_LONG = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
]

export function pad2(n: number): string {
  return String(n).padStart(2, '0')
}

export function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1)
}

export function todayISO(): string {
  const d = new Date()
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`
}

export function monthOf(iso: string): string {
  return iso.slice(0, 7)
}

export function currentMonth(): string {
  return todayISO().slice(0, 7)
}

export function monthParts(month: string): { year: number; month: number } {
  const [year, m] = month.split('-').map(Number)
  return { year, month: m }
}

export function addMonths(month: string, delta: number): string {
  const { year, month: m } = monthParts(month)
  const d = new Date(year, m - 1 + delta, 1)
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}`
}

export function monthDiff(from: string, to: string): number {
  const a = monthParts(from)
  const b = monthParts(to)
  return (b.year - a.year) * 12 + (b.month - a.month)
}

export function daysInMonth(month: string): number {
  const { year, month: m } = monthParts(month)
  return new Date(year, m, 0).getDate()
}

export function dateInMonth(month: string, day: number): string {
  const { year, month: m } = monthParts(month)
  const safeDay = Math.min(Math.max(1, Math.round(day)), daysInMonth(month))
  return `${year}-${pad2(m)}-${pad2(safeDay)}`
}

export function dayOf(iso: string): number {
  return Number(iso.slice(8, 10))
}

export function monthLabel(month: string): string {
  const { year, month: m } = monthParts(month)
  return `${capitalize(MONTHS_LONG[m - 1])} de ${year}`
}

export function monthShort(month: string): string {
  const { month: m } = monthParts(month)
  return capitalize(MONTHS_SHORT[m - 1])
}

export function monthShortYear(month: string): string {
  const { year, month: m } = monthParts(month)
  return `${capitalize(MONTHS_SHORT[m - 1])}/${String(year).slice(2)}`
}

export function formatDate(iso: string): string {
  const { month: m } = monthParts(monthOf(iso))
  return `${dayOf(iso)} ${MONTHS_SHORT[m - 1]}`
}

export function formatFullDate(iso: string): string {
  return `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`
}

export function lastNMonths(end: string, n: number): string[] {
  return Array.from({ length: n }, (_, i) => addMonths(end, -(n - 1 - i)))
}

export function earliestMonth(transactions: { date: string }[]): string | null {
  if (!transactions.length) return null
  return transactions.reduce((min, tx) => (monthOf(tx.date) < min ? monthOf(tx.date) : min), monthOf(transactions[0].date))
}
