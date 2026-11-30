export type ThemePreset =
  | 'default'
  | 'ocean'
  | 'sunset'
  | 'forest'
  | 'midnight'
  | 'rose'

export interface ThemePresetDef {
  id: ThemePreset
  name: string
  description: string
  accent: string
  /** Variáveis CSS completas aplicadas no modo claro. */
  light: Record<string, string>
  /** Variáveis CSS completas aplicadas no modo escuro. */
  dark: Record<string, string>
}

const PRESETS: ThemePresetDef[] = [
  {
    id: 'default',
    name: 'Padrão (Teal)',
    description: 'Tema original do Fluxo.',
    accent: '#0d9488',
    light: {},
    dark: {},
  },
  {
    id: 'ocean',
    name: 'Oceano',
    description: 'Azuis profundos em todo o sistema.',
    accent: '#2563eb',
    light: {
      '--bg': '#eef4fb',
      '--bg-soft': '#e3edf9',
      '--surface': '#ffffff',
      '--surface-2': '#f4f8fd',
      '--surface-3': '#e6eef9',
      '--border': '#d7e3f2',
      '--border-strong': '#bccfe6',
      '--text': '#0b1a33',
      '--text-soft': '#29405f',
      '--muted': '#5b7391',
      '--muted-2': '#8aa0ba',
      '--chart-grid': '#dfe9f5',
      '--sidebar-bg': '#081428',
      '--sidebar-bg-2': '#0d2140',
      '--sidebar-text': '#c7d7ee',
      '--sidebar-muted': '#7f97b8',
      '--sidebar-border': 'rgba(148, 180, 220, 0.16)',
    },
    dark: {
      '--bg': '#050c18',
      '--bg-soft': '#081222',
      '--surface': '#0c182a',
      '--surface-2': '#102036',
      '--surface-3': '#162a45',
      '--border': '#1c3150',
      '--border-strong': '#294568',
      '--text': '#e4edfa',
      '--text-soft': '#c3d3e8',
      '--muted': '#8ba2bf',
      '--muted-2': '#5f7897',
      '--chart-grid': '#162a45',
      '--sidebar-bg': '#040a14',
      '--sidebar-bg-2': '#071527',
      '--sidebar-text': '#c7d7ee',
      '--sidebar-muted': '#6d86a8',
      '--sidebar-border': 'rgba(148, 180, 220, 0.12)',
    },
  },
  {
    id: 'sunset',
    name: 'Pôr do sol',
    description: 'Laranjas e âmbar quentes.',
    accent: '#ea580c',
    light: {
      '--bg': '#fdf5ed',
      '--bg-soft': '#faecdf',
      '--surface': '#ffffff',
      '--surface-2': '#fdf8f2',
      '--surface-3': '#f7eadb',
      '--border': '#f0dfcd',
      '--border-strong': '#e3c9ae',
      '--text': '#2a1508',
      '--text-soft': '#57331a',
      '--muted': '#8a6548',
      '--muted-2': '#b59478',
      '--chart-grid': '#f4e4d3',
      '--sidebar-bg': '#261105',
      '--sidebar-bg-2': '#3a1c09',
      '--sidebar-text': '#f0dcc8',
      '--sidebar-muted': '#b28d6c',
      '--sidebar-border': 'rgba(230, 190, 150, 0.16)',
    },
    dark: {
      '--bg': '#140a04',
      '--bg-soft': '#1d0f06',
      '--surface': '#25140a',
      '--surface-2': '#2e1a0d',
      '--surface-3': '#3d2412',
      '--border': '#452a15',
      '--border-strong': '#5d3a1f',
      '--text': '#faead9',
      '--text-soft': '#eed6bd',
      '--muted': '#c09a76',
      '--muted-2': '#8f6c4d',
      '--chart-grid': '#3d2412',
      '--sidebar-bg': '#0e0603',
      '--sidebar-bg-2': '#1a0c05',
      '--sidebar-text': '#f0dcc8',
      '--sidebar-muted': '#9c7658',
      '--sidebar-border': 'rgba(230, 190, 150, 0.12)',
    },
  },
  {
    id: 'forest',
    name: 'Floresta',
    description: 'Verdes naturais em todo o sistema.',
    accent: '#16a34a',
    light: {
      '--bg': '#eef7f0',
      '--bg-soft': '#e2f1e6',
      '--surface': '#ffffff',
      '--surface-2': '#f4faf6',
      '--surface-3': '#e6f2e9',
      '--border': '#d5e8da',
      '--border-strong': '#b9d8c1',
      '--text': '#0a1f12',
      '--text-soft': '#24452f',
      '--muted': '#547a61',
      '--muted-2': '#87a891',
      '--chart-grid': '#dcece0',
      '--sidebar-bg': '#06180d',
      '--sidebar-bg-2': '#0b2616',
      '--sidebar-text': '#c8e2d0',
      '--sidebar-muted': '#7aa388',
      '--sidebar-border': 'rgba(150, 210, 170, 0.16)',
    },
    dark: {
      '--bg': '#040e08',
      '--bg-soft': '#07160d',
      '--surface': '#0b1d12',
      '--surface-2': '#0f2618',
      '--surface-3': '#153321',
      '--border': '#1a3d27',
      '--border-strong': '#27563a',
      '--text': '#e2f3e8',
      '--text-soft': '#c2e0cd',
      '--muted': '#86ab94',
      '--muted-2': '#5d7f69',
      '--chart-grid': '#153321',
      '--sidebar-bg': '#020a05',
      '--sidebar-bg-2': '#05150c',
      '--sidebar-text': '#c8e2d0',
      '--sidebar-muted': '#638a70',
      '--sidebar-border': 'rgba(150, 210, 170, 0.12)',
    },
  },
  {
    id: 'midnight',
    name: 'Meia-noite',
    description: 'Roxos noturnos em todo o sistema.',
    accent: '#7c3aed',
    light: {
      '--bg': '#f5f1fc',
      '--bg-soft': '#ece4fa',
      '--surface': '#ffffff',
      '--surface-2': '#f9f6fe',
      '--surface-3': '#efe8fb',
      '--border': '#e2d7f5',
      '--border-strong': '#cbb9ea',
      '--text': '#150a2a',
      '--text-soft': '#3a2a5c',
      '--muted': '#6b5a8c',
      '--muted-2': '#9c8cb8',
      '--chart-grid': '#e8dff7',
      '--sidebar-bg': '#100722',
      '--sidebar-bg-2': '#1b0e38',
      '--sidebar-text': '#d9ccf2',
      '--sidebar-muted': '#9a86bd',
      '--sidebar-border': 'rgba(180, 160, 220, 0.16)',
    },
    dark: {
      '--bg': '#08040f',
      '--bg-soft': '#0d0719',
      '--surface': '#130b24',
      '--surface-2': '#1a1031',
      '--surface-3': '#241640',
      '--border': '#2c1b4c',
      '--border-strong': '#41296b',
      '--text': '#ece4fa',
      '--text-soft': '#d6c9ef',
      '--muted': '#a48fc4',
      '--muted-2': '#77639a',
      '--chart-grid': '#241640',
      '--sidebar-bg': '#06030c',
      '--sidebar-bg-2': '#0d0619',
      '--sidebar-text': '#d9ccf2',
      '--sidebar-muted': '#816da6',
      '--sidebar-border': 'rgba(180, 160, 220, 0.12)',
    },
  },
  {
    id: 'rose',
    name: 'Rosé',
    description: 'Rosas suaves em todo o sistema.',
    accent: '#db2777',
    light: {
      '--bg': '#fdf1f6',
      '--bg-soft': '#fbe4ee',
      '--surface': '#ffffff',
      '--surface-2': '#fdf6f9',
      '--surface-3': '#f9e8f0',
      '--border': '#f3d8e4',
      '--border-strong': '#e8bcd0',
      '--text': '#2a0a1a',
      '--text-soft': '#5a2a40',
      '--muted': '#8c5a71',
      '--muted-2': '#b88fa2',
      '--chart-grid': '#f7e3ec',
      '--sidebar-bg': '#260a18',
      '--sidebar-bg-2': '#3a0e24',
      '--sidebar-text': '#f0d0de',
      '--sidebar-muted': '#b88a9f',
      '--sidebar-border': 'rgba(230, 170, 195, 0.16)',
    },
    dark: {
      '--bg': '#14060d',
      '--bg-soft': '#1d0a13',
      '--surface': '#25101b',
      '--surface-2': '#2e1422',
      '--surface-3': '#3d1b2e',
      '--border': '#452036',
      '--border-strong': '#5d2e49',
      '--text': '#fae4ee',
      '--text-soft': '#eed0de',
      '--muted': '#c094a8',
      '--muted-2': '#8f6a7c',
      '--chart-grid': '#3d1b2e',
      '--sidebar-bg': '#0e0409',
      '--sidebar-bg-2': '#1a0a12',
      '--sidebar-text': '#f0d0de',
      '--sidebar-muted': '#9c6d82',
      '--sidebar-border': 'rgba(230, 170, 195, 0.12)',
    },
  },
]

export function themePresets(): ThemePresetDef[] {
  return PRESETS
}

export function getThemePreset(id: unknown): ThemePresetDef {
  return PRESETS.find((p) => p.id === id) ?? PRESETS[0]
}

export function isValidThemePreset(value: unknown): value is ThemePreset {
  return PRESETS.some((p) => p.id === value)
}

export function applyThemePreset(id: unknown, theme: 'light' | 'dark') {
  const preset = getThemePreset(id)
  const root = document.documentElement
  // limpa vars customizadas anteriores de todos os presets
  for (const p of PRESETS) {
    for (const key of Object.keys(p.light)) root.style.removeProperty(key)
    for (const key of Object.keys(p.dark)) root.style.removeProperty(key)
  }
  const vars = theme === 'dark' ? preset.dark : preset.light
  for (const [key, value] of Object.entries(vars)) {
    root.style.setProperty(key, value)
  }
}