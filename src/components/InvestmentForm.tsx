import { useState, type FormEvent } from 'react'
import type { Investment, InvestmentType } from '../types'
import { useStore } from '../store'
import { useToast } from './feedback'
import { Button, Field, Input, Modal, Select, Textarea } from './ui'
import { INVESTMENT_TYPE_GROUPS, INVESTMENT_TYPE_OPTIONS } from '../lib/investments'
import { todayISO } from '../lib/date'
import { parseAmount, round2 } from '../lib/money'

interface Props {
  investment?: Investment
  onClose: () => void
}

type Errors = Partial<Record<'name' | 'invested' | 'current' | 'date', string>>

export function InvestmentForm({ investment, onClose }: Props) {
  const { addInvestment, updateInvestment } = useStore()
  const toast = useToast()

  const [name, setName] = useState(investment?.name ?? '')
  const [type, setType] = useState<InvestmentType>(investment?.type ?? 'tesouro')
  const [institution, setInstitution] = useState(investment?.institution ?? '')
  const [invested, setInvested] = useState(
    investment ? investment.invested.toFixed(2).replace('.', ',') : '',
  )
  const [current, setCurrent] = useState(
    investment ? investment.current.toFixed(2).replace('.', ',') : '',
  )
  const [date, setDate] = useState(investment?.date ?? todayISO())
  const [notes, setNotes] = useState(investment?.notes ?? '')
  const [errors, setErrors] = useState<Errors>({})

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    const nextErrors: Errors = {}
    const trimmed = name.trim()
    const parsedInvested = parseAmount(invested)
    const parsedCurrent = current.trim() ? parseAmount(current) : parsedInvested

    if (!trimmed) nextErrors.name = 'Dê um nome ao investimento.'
    if (parsedInvested === null || parsedInvested <= 0) {
      nextErrors.invested = 'Informe um valor aplicado maior que zero.'
    }
    if (parsedCurrent === null || parsedCurrent < 0) {
      nextErrors.current = 'Informe um valor atual válido.'
    }
    if (!date) nextErrors.date = 'Informe a data da aplicação.'

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors)
      return
    }

    const payload = {
      name: trimmed,
      type,
      institution: institution.trim() || undefined,
      invested: round2(parsedInvested as number),
      current: round2(parsedCurrent as number),
      date,
      notes: notes.trim() || undefined,
    }

    if (investment) {
      updateInvestment(investment.id, payload)
      toast('Investimento atualizado.')
    } else {
      addInvestment(payload)
      toast('Investimento adicionado à carteira.')
    }
    onClose()
  }

  return (
    <Modal
      title={investment ? 'Editar investimento' : 'Novo investimento'}
      subtitle="Acompanhe o valor aplicado e a evolução da sua carteira."
      onClose={onClose}
      footer={
        <div className="modal-foot-row">
          <span />
          <div className="modal-foot-actions">
            <Button variant="ghost" onClick={onClose}>
              Cancelar
            </Button>
            <Button variant="primary" icon="check" type="submit" form="investment-form">
              Salvar
            </Button>
          </div>
        </div>
      }
    >
      <form id="investment-form" className="form" onSubmit={handleSubmit} noValidate>
        <Field label="Nome do investimento" htmlFor="investment-name" error={errors.name}>
          <Input
            id="investment-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Ex.: Tesouro Selic 2029, CDB banco X…"
            autoFocus
            maxLength={80}
          />
        </Field>

        <div className="form-row">
          <Field label="Tipo de investimento" htmlFor="investment-type">
            <Select
              id="investment-type"
              value={type}
              onChange={(event) => setType(event.target.value as InvestmentType)}
            >
              {INVESTMENT_TYPE_GROUPS.map((group) => (
                <optgroup key={group} label={group}>
                  {INVESTMENT_TYPE_OPTIONS.filter((option) => option.group === group).map(
                    (option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ),
                  )}
                </optgroup>
              ))}
            </Select>
          </Field>
          <Field label="Instituição" htmlFor="investment-institution" hint="Opcional.">
            <Input
              id="investment-institution"
              value={institution}
              onChange={(event) => setInstitution(event.target.value)}
              placeholder="Ex.: Banco do Brasil, XP…"
              maxLength={80}
            />
          </Field>
        </div>

        <div className="form-row">
          <Field label="Valor aplicado" htmlFor="investment-invested" error={errors.invested}>
            <div className={`money-input ${errors.invested ? 'invalid' : ''}`}>
              <span>R$</span>
              <input
                id="investment-invested"
                value={invested}
                onChange={(event) => setInvested(event.target.value)}
                placeholder="0,00"
                inputMode="decimal"
                autoComplete="off"
              />
            </div>
          </Field>
          <Field
            label="Valor atual"
            htmlFor="investment-current"
            error={errors.current}
            hint="Deixe em branco para usar o valor aplicado."
          >
            <div className={`money-input ${errors.current ? 'invalid' : ''}`}>
              <span>R$</span>
              <input
                id="investment-current"
                value={current}
                onChange={(event) => setCurrent(event.target.value)}
                placeholder="0,00"
                inputMode="decimal"
                autoComplete="off"
              />
            </div>
          </Field>
        </div>

        <Field label="Data da aplicação" htmlFor="investment-date" error={errors.date}>
          <Input
            id="investment-date"
            type="date"
            value={date}
            onChange={(event) => setDate(event.target.value)}
          />
        </Field>

        <Field label="Observações" htmlFor="investment-notes" hint="Opcional.">
          <Textarea
            id="investment-notes"
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            placeholder="Vencimento, indexador, corretora ou outra anotação…"
            rows={2}
            maxLength={240}
          />
        </Field>
      </form>
    </Modal>
  )
}
