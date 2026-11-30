export const DEFAULT_ACCENT = '#0d9488'

export function isValidHex(value: unknown): value is string {
  return typeof value === 'string' && /^#[0-9a-fA-F]{6}$/.test(value)
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '')
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16),
  }
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)))
  return '#' + [clamp(r), clamp(g), clamp(b)].map((n) => n.toString(16).padStart(2, '0')).join('')
}

export function lighten(hex: string, amount: number): string {
  const { r, g, b } = hexToRgb(hex)
  return rgbToHex(r + (255 - r) * amount, g + (255 - g) * amount, b + (255 - b) * amount)
}

export function darken(hex: string, amount: number): string {
  const { r, g, b } = hexToRgb(hex)
  return rgbToHex(r * (1 - amount), g * (1 - amount), b * (1 - amount))
}

export function alpha(hex: string, a: number): string {
  const { r, g, b } = hexToRgb(hex)
  return 'rgba(' + r + ', ' + g + ', ' + b + ', ' + a + ')'
}

export function applyAccent(hex: string) {
  if (!isValidHex(hex)) return
  const root = document.documentElement
  const dark = root.getAttribute('data-theme') === 'dark'
  root.style.setProperty('--brand', hex)
  root.style.setProperty('--chart-income', hex)
  root.style.setProperty('--chart-line', hex)
  if (dark) {
    root.style.setProperty('--brand-strong', lighten(hex, 0.2))
    root.style.setProperty('--brand-soft', alpha(hex, 0.13))
    root.style.setProperty('--brand-ink', lighten(hex, 0.4))
    root.style.setProperty('--ring', alpha(hex, 0.22))
    root.style.setProperty('--sidebar-active', alpha(hex, 0.12))
  } else {
    root.style.setProperty('--brand-strong', darken(hex, 0.15))
    root.style.setProperty('--brand-soft', lighten(hex, 0.85))
    root.style.setProperty('--brand-ink', darken(hex, 0.35))
    root.style.setProperty('--ring', alpha(hex, 0.18))
    root.style.setProperty('--sidebar-active', alpha(hex, 0.13))
  }
}