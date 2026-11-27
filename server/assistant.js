/**
 * Assistente financeiro do Fluxo.
 *
 * - Monta um contexto com os dados agregados do usuário (nunca envia senhas).
 * - Se AI_API_KEY estiver configurada, usa um provedor compatível com OpenAI.
 * - Sem chave (ou em caso de falha), responde com uma análise local determinística,
 *   garantindo que o assistente funcione sempre.
 */

const MONTHS = [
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

export function getAssistantConfig() {
  const apiKey =
    process.env.AI_API_KEY || process.env.GEMINI_API_KEY || process.env.OPENAI_API_KEY || ''
  const explicit = (process.env.AI_PROVIDER || '').toLowerCase()
  // Detecta automaticamente chaves do Google AI Studio (Gemini).
  const provider =
    explicit === 'gemini' || explicit === 'openai'
      ? explicit
      : /^(AQ\.|AIza)/.test(apiKey)
        ? 'gemini'
        : 'openai'

  const defaults =
    provider === 'gemini'
      ? {
          baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
          model: 'gemini-3.5-flash-lite',
        }
      : { baseUrl: 'https://api.openai.com/v1', model: 'gpt-4o-mini' }

  return {
    provider,
    apiKey,
    baseUrl: (process.env.AI_BASE_URL || defaults.baseUrl).replace(/\/+$/, ''),
    model: process.env.AI_MODEL || defaults.model,
  }
}

export function isAiEnabled() {
  return Boolean(getAssistantConfig().apiKey)
}

/* ------------------------------- utilidades ------------------------------- */

const r2 = (value) => Math.round((value + Number.EPSILON) * 100) / 100
const pad2 = (n) => String(n).padStart(2, '0')
const money = (value) =>
  Number(value || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const pct = (value) => `${Math.round(Number(value) || 0)}%`

function todayISO() {
  const d = new Date()
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`
}
const monthOf = (iso) => String(iso).slice(0, 7)
const currentMonth = () => todayISO().slice(0, 7)

function addMonths(month, delta) {
  const [year, m] = month.split('-').map(Number)
  const d = new Date(year, m - 1 + delta, 1)
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}`
}

function daysInMonth(month) {
  const [year, m] = month.split('-').map(Number)
  return new Date(year, m, 0).getDate()
}

function monthLabel(month) {
  const [year, m] = month.split('-').map(Number)
  return `${MONTHS[m - 1]} de ${year}`
}

function normalize(text) {
  return String(text)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
}

/* -------------------------------- análise -------------------------------- */

export function occurrencesForMonth(transactions, month) {
  const out = []
  for (const tx of transactions) {
    const base = monthOf(tx.date)
    if (tx.recurrence === 'monthly') {
      if (month < base) continue
      const day = Math.min(Number(tx.date.slice(8, 10)) || 1, daysInMonth(month))
      out.push({ ...tx, date: `${month}-${pad2(day)}` })
    } else if (base === month) {
      out.push(tx)
    }
  }
  return out
}

function summarizeMonth(transactions, month) {
  let income = 0
  let expense = 0
  let priorityExpense = 0
  let nonPriorityExpense = 0
  const occurrences = occurrencesForMonth(transactions, month)

  for (const tx of occurrences) {
    if (tx.type === 'income') {
      income += tx.amount
    } else {
      expense += tx.amount
      if (tx.priority === 'non_priority') nonPriorityExpense += tx.amount
      else priorityExpense += tx.amount
    }
  }

  const net = income - expense
  return {
    income: r2(income),
    expense: r2(expense),
    net: r2(net),
    priorityExpense: r2(priorityExpense),
    nonPriorityExpense: r2(nonPriorityExpense),
    count: occurrences.length,
    savingRate: income > 0 ? r2((net / income) * 100) : 0,
  }
}

function balanceOn(transactions, initialBalance, endISO) {
  let total = initialBalance
  const endMonth = monthOf(endISO)

  for (const tx of transactions) {
    if (tx.recurrence === 'monthly') {
      let month = monthOf(tx.date)
      if (month > endMonth) continue
      while (month <= endMonth) {
        const day = Math.min(Number(tx.date.slice(8, 10)) || 1, daysInMonth(month))
        const iso = `${month}-${pad2(day)}`
        if (iso <= endISO) total += tx.type === 'income' ? tx.amount : -tx.amount
        month = addMonths(month, 1)
      }
    } else if (tx.date <= endISO) {
      total += tx.type === 'income' ? tx.amount : -tx.amount
    }
  }

  return r2(total)
}

function groupBreakdown(state, month) {
  const spent = new Map()
  const nonPriority = new Map()

  for (const tx of occurrencesForMonth(state.transactions, month)) {
    if (tx.type !== 'expense') continue
    spent.set(tx.groupId, (spent.get(tx.groupId) ?? 0) + tx.amount)
    if (tx.priority === 'non_priority') {
      nonPriority.set(tx.groupId, (nonPriority.get(tx.groupId) ?? 0) + tx.amount)
    }
  }

  return state.groups
    .filter((group) => group.type === 'expense')
    .map((group) => {
      const value = r2(spent.get(group.id) ?? 0)
      const budget = group.budget ?? 0
      return {
        nome: group.name,
        gasto: value,
        naoPrioritario: r2(nonPriority.get(group.id) ?? 0),
        orcamento: budget,
        percentual: budget > 0 ? r2((value / budget) * 100) : null,
        estourou: budget > 0 && value > budget,
        restante: budget > 0 ? r2(Math.max(0, budget - value)) : null,
      }
    })
    .filter((group) => group.gasto > 0 || group.orcamento > 0)
    .sort((a, b) => b.gasto - a.gasto)
}

function monthlyFixed(transactions) {
  let income = 0
  let expense = 0
  const entries = []
  for (const tx of transactions) {
    if (tx.recurrence !== 'monthly') continue
    entries.push({
      descricao: tx.description,
      valor: tx.amount,
      tipo: tx.type,
      prioridade: tx.priority,
    })
    if (tx.type === 'income') income += tx.amount
    else expense += tx.amount
  }
  return { income: r2(income), expense: r2(expense), entries }
}

function averageVariable(transactions, months, type) {
  const end = currentMonth()
  const window = new Set()
  for (let i = 0; i < months; i += 1) window.add(addMonths(end, -i))

  let total = 0
  for (const tx of transactions) {
    if (tx.recurrence === 'monthly' || tx.type !== type) continue
    if (!window.has(monthOf(tx.date))) continue
    total += tx.amount
  }
  return r2(total / months)
}

function projection(state) {
  const fixed = monthlyFixed(state.transactions)
  const variableIncome = averageVariable(state.transactions, 3, 'income')
  const variableExpense = averageVariable(state.transactions, 3, 'expense')
  const monthlyNet = r2(fixed.income + variableIncome - fixed.expense - variableExpense)
  const today = todayISO()
  const start = balanceOn(state.transactions, state.settings.initialBalance, today)

  return {
    saldoHoje: start,
    receitaFixa: fixed.income,
    despesaFixa: fixed.expense,
    receitaVariavelMedia: variableIncome,
    despesaVariavelMedia: variableExpense,
    saldoMensalMedio: monthlyNet,
    saldo6Meses: r2(start + monthlyNet * 6),
    saldo12Meses: r2(start + monthlyNet * 12),
    fixos: fixed.entries,
  }
}

export function buildContext(state) {
  const month = currentMonth()
  const summary = summarizeMonth(state.transactions, month)
  const previous = summarizeMonth(state.transactions, addMonths(month, -1))
  const groups = groupBreakdown(state, month)
  const proj = projection(state)

  return {
    moeda: 'BRL',
    dataHoje: todayISO(),
    mesAtual: monthLabel(month),
    nomeUsuario: state.settings.name || null,
    saldoEmConta: proj.saldoHoje,
    mes: {
      receitas: summary.income,
      despesas: summary.expense,
      saldo: summary.net,
      taxaPoupanca: summary.savingRate,
      despesasPrioritarias: summary.priorityExpense,
      despesasNaoPrioritarias: summary.nonPriorityExpense,
      percentualNaoPrioritario:
        summary.expense > 0 ? r2((summary.nonPriorityExpense / summary.expense) * 100) : 0,
      lancamentos: summary.count,
    },
    mesAnterior: {
      receitas: previous.income,
      despesas: previous.expense,
      saldo: previous.net,
    },
    grupos: groups.slice(0, 8),
    orcamentosEstourados: groups.filter((group) => group.estourou),
    maioresGastosNaoPrioritarios: groups
      .filter((group) => group.naoPrioritario > 0)
      .sort((a, b) => b.naoPrioritario - a.naoPrioritario)
      .slice(0, 4),
    fixosMensais: {
      receitas: proj.receitaFixa,
      despesas: proj.despesaFixa,
      lancamentos: proj.fixos.slice(0, 12),
    },
    variaveisMedios3Meses: {
      receitas: proj.receitaVariavelMedia,
      despesas: proj.despesaVariavelMedia,
    },
    projecao: {
      saldoMedioMensal: proj.saldoMensalMedio,
      saldoEm6Meses: proj.saldo6Meses,
      saldoEm12Meses: proj.saldo12Meses,
    },
    totais: {
      lancamentos: state.transactions.length,
      grupos: state.groups.length,
    },
  }
}

/* -------------------------------- insights -------------------------------- */

export function buildInsights(context) {
  const c = context
  const list = []

  if (c.totais.lancamentos === 0) {
    return [
      {
        tone: 'info',
        title: 'Comece registrando seus lançamentos',
        text: 'Assim que você adicionar receitas e despesas, eu consigo analisar seus hábitos e sugerir melhorias.',
      },
    ]
  }

  if (c.orcamentosEstourados.length > 0) {
    const group = c.orcamentosEstourados[0]
    list.push({
      tone: 'warning',
      title: `Orçamento de ${group.nome} estourado`,
      text: `Você gastou ${money(group.gasto)} de um limite de ${money(group.orcamento)} (${pct(group.percentual)}). Vale revisar esses gastos ou ajustar o orçamento.`,
    })
  }

  if (c.mes.despesasNaoPrioritarias > 0 && c.mes.percentualNaoPrioritario >= 12) {
    list.push({
      tone: 'info',
      title: 'Espaço para economizar',
      text: `Gastos não prioritários somam ${money(c.mes.despesasNaoPrioritarias)} (${pct(c.mes.percentualNaoPrioritario)} das despesas). Cortar 20% liberaria cerca de ${money(c.mes.despesasNaoPrioritarias * 0.2)} por mês.`,
    })
  }

  if (c.mes.taxaPoupanca < 10) {
    list.push({
      tone: 'warning',
      title: 'Taxa de poupança baixa',
      text: `Você poupou ${pct(c.mes.taxaPoupanca)} da renda neste mês. Uma meta comum é guardar de 10% a 20%.`,
    })
  } else if (c.mes.taxaPoupanca >= 20) {
    list.push({
      tone: 'success',
      title: 'Boa taxa de poupança',
      text: `Você guardou ${pct(c.mes.taxaPoupanca)} da renda neste mês. Considere dar um destino a esse valor.`,
    })
  }

  if (c.grupos.length > 0) {
    const top = c.grupos[0]
    list.push({
      tone: 'info',
      title: `Maior gasto: ${top.nome}`,
      text: `${money(top.gasto)} neste mês${top.percentual !== null ? ` — ${pct(top.percentual)} do orçamento` : ''}.`,
    })
  }

  if (c.projecao.saldoEm6Meses < 0) {
    list.push({
      tone: 'warning',
      title: 'Projeção de saldo negativo',
      text: `No ritmo atual, seu saldo pode ficar negativo em 6 meses (${money(c.projecao.saldoEm6Meses)}). Reduzir gastos não prioritários ajudaria.`,
    })
  } else if (c.projecao.saldoMensalMedio > 0) {
    list.push({
      tone: 'success',
      title: 'Tendência positiva',
      text: `Sobram em média ${money(c.projecao.saldoMensalMedio)} por mês. Em 12 meses a projeção é ${money(c.projecao.saldoEm12Meses)}.`,
    })
  }

  return list.slice(0, 4)
}

export function buildSuggestions(context) {
  const suggestions = ['Onde posso economizar?', 'Como estão meus orçamentos?']
  if (context.totais.lancamentos > 0) {
    suggestions.push('Como será meu saldo em 6 meses?')
    suggestions.push('Quais são meus maiores gastos?')
  } else {
    suggestions.push('Como começar a organizar minhas finanças?')
  }
  return suggestions.slice(0, 4)
}

/* ------------------------------ respostas locais ------------------------------ */

function topGroupsText(groups, limit = 3) {
  return groups
    .slice(0, limit)
    .map((group) => `• ${group.nome}: ${money(group.gasto)}`)
    .join('\n')
}

function greetingAnswer(c) {
  const name = c.nomeUsuario ? `, ${c.nomeUsuario.split(' ')[0]}` : ''
  return `Olá${name}! Este é o seu panorama de ${c.mesAtual}:\n\n• Saldo em conta: ${money(c.saldoEmConta)}\n• Receitas: ${money(c.mes.receitas)}\n• Despesas: ${money(c.mes.despesas)}\n• Saldo do mês: ${money(c.mes.saldo)}\n\nPosso ajudar a encontrar onde economizar, revisar seus orçamentos ou projetar seu saldo. O que você quer saber?`
}

function savingsAnswer(c) {
  const lines = []
  lines.push('Estes são os melhores pontos para economizar:')
  lines.push('')
  lines.push(
    `1. Gastos não prioritários: ${money(c.mes.despesasNaoPrioritarias)} neste mês (${pct(c.mes.percentualNaoPrioritario)} das despesas). Cortar 20% liberaria cerca de ${money(c.mes.despesasNaoPrioritarias * 0.2)} por mês.`,
  )
  if (c.maioresGastosNaoPrioritarios.length > 0) {
    lines.push('2. Onde estão esses gastos:')
    for (const group of c.maioresGastosNaoPrioritarios) {
      lines.push(`   • ${group.nome}: ${money(group.naoPrioritario)}`)
    }
  }
  if (c.orcamentosEstourados.length > 0) {
    const group = c.orcamentosEstourados[0]
    lines.push(
      `3. Atenção ao orçamento de ${group.nome}: ${money(group.gasto)} de ${money(group.orcamento)} (${pct(group.percentual)}).`,
    )
  }
  lines.push('')
  lines.push(
    'Sugestão prática: comece cortando 10% dos não prioritários neste mês e reavalie em 30 dias. Quer que eu detalhe algum grupo?',
  )
  return lines.join('\n')
}

function budgetAnswer(c) {
  const withBudget = c.grupos.filter((group) => group.orcamento > 0)
  if (withBudget.length === 0) {
    return 'Você ainda não definiu orçamentos mensais. Em "Grupos de gastos" você pode criar um limite para cada categoria e eu passo a acompanhar os excessos.'
  }
  const lines = ['Situação dos seus orçamentos neste mês:', '']
  for (const group of withBudget) {
    const status = group.estourou
      ? `estourou em ${money(group.gasto - group.orcamento)}`
      : `restam ${money(group.restante)}`
    lines.push(`• ${group.nome}: ${money(group.gasto)} de ${money(group.orcamento)} — ${pct(group.percentual)}, ${status}.`)
  }
  lines.push('')
  lines.push(
    c.orcamentosEstourados.length > 0
      ? 'Priorize os grupos que estouraram: reduza o ritmo de gastos ou ajuste o limite para algo realista.'
      : 'Nenhum orçamento estourado. Bom trabalho! Mantenha o acompanhamento semanal.',
  )
  return lines.join('\n')
}

function forecastAnswer(c) {
  const trend = c.projecao.saldoMedioMensal >= 0 ? 'positiva' : 'negativa'
  return `Projeção com base nos seus hábitos atuais:\n\n• Saldo hoje: ${money(c.saldoEmConta)}\n• Sobra média por mês: ${money(c.projecao.saldoMedioMensal)} (tendência ${trend})\n• Em 6 meses: ${money(c.projecao.saldoEm6Meses)}\n• Em 12 meses: ${money(c.projecao.saldoEm12Meses)}\n\nA projeção considera seus lançamentos fixos e a média de gastos variáveis dos últimos 3 meses. Na aba "Previsão financeira" você pode simular cortes e inflação.`
}

function spendingAnswer(c) {
  if (c.grupos.length === 0) {
    return 'Ainda não há despesas registradas neste mês. Adicione alguns lançamentos para eu mostrar onde seu dinheiro está indo.'
  }
  const lines = [`Seus maiores gastos em ${c.mesAtual}:`, '', topGroupsText(c.grupos, 5), '']
  lines.push(`Total de despesas: ${money(c.mes.despesas)}.`)
  lines.push(
    `Desses, ${money(c.mes.despesasNaoPrioritarias)} são não prioritários. Reduzir essa parte é o caminho mais rápido para sobrar mais no fim do mês.`,
  )
  return lines.join('\n')
}

function incomeAnswer(c) {
  return `Sobre sua renda:\n\n• Receitas do mês: ${money(c.mes.receitas)}\n• Receitas fixas mensais: ${money(c.fixosMensais.receitas)}\n• Média de receitas variáveis (3 meses): ${money(c.variaveisMedios3Meses.receitas)}\n\nCom despesas de ${money(c.mes.despesas)}, sua taxa de poupança está em ${pct(c.mes.taxaPoupanca)}.`
}

function priorityAnswer(c) {
  return `Divisão das despesas de ${c.mesAtual}:\n\n• Prioritárias: ${money(c.mes.despesasPrioritarias)} (${pct(100 - c.mes.percentualNaoPrioritario)})\n• Não prioritárias: ${money(c.mes.despesasNaoPrioritarias)} (${pct(c.mes.percentualNaoPrioritario)})\n\nO ideal é manter os não prioritários sob controle para proteger o essencial e ainda sobrar algo. Você pode simular um corte na aba "Previsão financeira".`
}

function overviewAnswer(c) {
  const lines = [
    `Resumo de ${c.mesAtual}:`,
    '',
    `• Receitas: ${money(c.mes.receitas)}`,
    `• Despesas: ${money(c.mes.despesas)}`,
    `• Saldo do mês: ${money(c.mes.saldo)}`,
    `• Saldo em conta: ${money(c.saldoEmConta)}`,
    '',
  ]
  if (c.orcamentosEstourados.length > 0) {
    lines.push(`Atenção: ${c.orcamentosEstourados.length} orçamento(s) estourado(s).`)
  }
  if (c.mes.despesasNaoPrioritarias > 0) {
    lines.push(
      `Cortar 20% dos gastos não prioritários liberaria cerca de ${money(c.mes.despesasNaoPrioritarias * 0.2)} por mês.`,
    )
  }
  lines.push('')
  lines.push('Pergunte sobre economia, orçamentos, gastos por grupo ou previsão de saldo.')
  return lines.join('\n')
}

function emptyAnswer() {
  return 'Ainda não há lançamentos na sua conta. Comece registrando sua renda e suas despesas principais — depois eu consigo analisar seus hábitos e sugerir melhorias.'
}

export function localAnswer(messages, context) {
  if (context.totais.lancamentos === 0) return emptyAnswer()

  const lastUser = [...messages].reverse().find((message) => message.role === 'user')
  const question = normalize(lastUser?.content ?? '')

  if (/^(oi|ola|bom dia|boa tarde|boa noite|e ai|hey|tudo bem)/.test(question)) {
    return greetingAnswer(context)
  }
  if (/(economizar|poupar|poupanca|reduzir|melhorar|cortar|dica|conselho|sobra)/.test(question)) {
    return savingsAnswer(context)
  }
  if (/(orcamento|limite|estour|exced)/.test(question)) {
    return budgetAnswer(context)
  }
  if (/(previs|futuro|proximos meses|6 meses|12 meses|saldo.*mes)/.test(question)) {
    return forecastAnswer(context)
  }
  if (/(gasto|gastando|onde.*dinheiro|categoria|grupo|maior)/.test(question)) {
    return spendingAnswer(context)
  }
  if (/(receita|renda|ganho|salario)/.test(question)) {
    return incomeAnswer(context)
  }
  if (/(priorit|essencial|superfluo|nao priorit)/.test(question)) {
    return priorityAnswer(context)
  }
  return overviewAnswer(context)
}

/* --------------------------------- provedor -------------------------------- */

function systemPrompt(context) {
  return `Você é o "Assistente Fluxo", um consultor financeiro pessoal amigável, direto e prático.

Regras:
- Responda sempre em português do Brasil.
- Baseie-se apenas nos DADOS FINANCEIROS abaixo; nunca invente números.
- Se faltar informação, diga que ainda não há dados suficientes.
- Formate valores em reais (ex.: R$ 1.234,56).
- Seja conciso: no máximo 6 parágrafos curtos ou uma lista de até 6 itens.
- Dê dicas práticas e priorizadas; destaque riscos (orçamento estourado, saldo negativo).
- Não peça dados sensíveis (CPF, senha, cartão) e não prometa rentabilidade.
- Você não substitui um profissional certificado.

DADOS FINANCEIROS (JSON):
${JSON.stringify(context, null, 2)}`
}

async function callProvider(messages, context) {
  const config = getAssistantConfig()
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 25000)

  try {
    const response = await fetch(`${config.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${config.apiKey}`,
      },
      body: JSON.stringify({
        model: config.model,
        temperature: 0.5,
        max_tokens: 800,
        messages: [
          { role: 'system', content: systemPrompt(context) },
          ...messages.slice(-12).map((message) => ({
            role: message.role,
            content: message.content,
          })),
        ],
      }),
      signal: controller.signal,
    })

    if (!response.ok) {
      const detail = await response.text().catch(() => '')
      throw new Error(`provedor respondeu ${response.status}: ${detail.slice(0, 200)}`)
    }

    const data = await response.json()
    const content = data?.choices?.[0]?.message?.content
    if (typeof content !== 'string' || !content.trim()) {
      throw new Error('resposta vazia do provedor')
    }
    return content.trim()
  } finally {
    clearTimeout(timeout)
  }
}

export async function generateReply({ messages, context }) {
  if (isAiEnabled()) {
    try {
      const config = getAssistantConfig()
      const reply = await callProvider(messages, context)
      return { reply, source: 'ai', model: config.model }
    } catch (error) {
      console.error('[fluxo] assistente IA indisponível:', error.message)
      return {
        reply: localAnswer(messages, context),
        source: 'local',
        warning: 'Não consegui falar com a IA agora; respondi com a análise local.',
      }
    }
  }

  return { reply: localAnswer(messages, context), source: 'local' }
}
