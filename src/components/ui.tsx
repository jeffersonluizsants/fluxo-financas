import {
  useEffect,
  useId,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react'
import { createPortal } from 'react-dom'
import { Icon, type IconName } from './Icon'
import { addMonths, currentMonth, monthLabel } from '../lib/date'

/* ---------------------------------- Button --------------------------------- */

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'soft'
  size?: 'sm' | 'md'
  icon?: IconName
}

export function Button({
  variant = 'secondary',
  size = 'md',
  icon,
  className = '',
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type="button"
      className={`btn btn-${variant} btn-${size} ${children ? '' : 'btn-icon-only'} ${className}`}
      {...props}
    >
      {icon && <Icon name={icon} size={size === 'sm' ? 15 : 17} />}
      {children}
    </button>
  )
}

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  icon: IconName
  label: string
  tone?: 'default' | 'danger'
}

export function IconButton({ icon, label, tone = 'default', className = '', ...props }: IconButtonProps) {
  return (
    <button
      type="button"
      className={`icon-btn ${tone === 'danger' ? 'icon-btn-danger' : ''} ${className}`}
      aria-label={label}
      title={label}
      {...props}
    >
      <Icon name={icon} size={16} />
    </button>
  )
}

/* ----------------------------------- Card ---------------------------------- */

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <section className={`card ${className}`}>{children}</section>
}

export function CardHead({
  title,
  subtitle,
  action,
  icon,
}: {
  title: ReactNode
  subtitle?: ReactNode
  action?: ReactNode
  icon?: IconName
}) {
  return (
    <header className="card-head">
      <div className="card-head-main">
        {icon && (
          <span className="card-head-icon">
            <Icon name={icon} size={17} />
          </span>
        )}
        <div>
          <h2 className="card-title">{title}</h2>
          {subtitle && <p className="card-subtitle">{subtitle}</p>}
        </div>
      </div>
      {action && <div className="card-head-action">{action}</div>}
    </header>
  )
}

/* ---------------------------------- Badge ---------------------------------- */

type BadgeTone = 'priority' | 'non' | 'income' | 'expense' | 'neutral' | 'warning' | 'success'

export function Badge({
  tone = 'neutral',
  children,
  dot = false,
  icon,
}: {
  tone?: BadgeTone
  children: ReactNode
  dot?: boolean
  icon?: IconName
}) {
  return (
    <span className={`badge badge-${tone}`}>
      {dot && <span className="badge-dot" />}
      {icon && <Icon name={icon} size={12} />}
      {children}
    </span>
  )
}

/* --------------------------------- Progress -------------------------------- */

export function Progress({
  value,
  max = 100,
  tone = 'brand',
  className = '',
}: {
  value: number
  max?: number
  tone?: 'brand' | 'danger' | 'warning' | 'success'
  className?: string
}) {
  const percent = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0
  return (
    <div
      className={`progress ${className}`}
      role="progressbar"
      aria-valuenow={Math.round(percent)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div className={`progress-fill progress-${tone}`} style={{ width: `${percent}%` }} />
    </div>
  )
}

/* -------------------------------- Segmented -------------------------------- */

interface SegmentedOption<T extends string> {
  value: T
  label: string
  icon?: IconName
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  ariaLabel,
  className = '',
}: {
  value: T
  options: SegmentedOption<T>[]
  onChange: (value: T) => void
  ariaLabel?: string
  className?: string
}) {
  return (
    <div className={`segmented ${className}`} role="group" aria-label={ariaLabel}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          className={value === option.value ? 'active' : ''}
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
        >
          {option.icon && <Icon name={option.icon} size={15} />}
          <span>{option.label}</span>
        </button>
      ))}
    </div>
  )
}

/* ---------------------------------- Fields --------------------------------- */

export function Field({
  label,
  htmlFor,
  hint,
  error,
  children,
  className = '',
}: {
  label: string
  htmlFor?: string
  hint?: ReactNode
  error?: string
  children: ReactNode
  className?: string
}) {
  return (
    <div className={`field ${className}`}>
      <label className="field-label" htmlFor={htmlFor}>
        {label}
      </label>
      {children}
      {error ? (
        <p className="field-error" role="alert">
          {error}
        </p>
      ) : (
        hint && <p className="field-hint">{hint}</p>
      )}
    </div>
  )
}

export function Input({ className = '', ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={`input ${className}`} {...props} />
}

export function Select({ className = '', children, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={`select ${className}`} {...props}>
      {children}
    </select>
  )
}

export function Textarea({ className = '', ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={`textarea ${className}`} {...props} />
}

/* ---------------------------------- Modal ---------------------------------- */

export function Modal({
  title,
  subtitle,
  children,
  footer,
  onClose,
  size = 'md',
}: {
  title: string
  subtitle?: string
  children: ReactNode
  footer?: ReactNode
  onClose: () => void
  size?: 'sm' | 'md' | 'lg'
}) {
  const titleId = useId()

  useEffect(() => {
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [onClose])

  return createPortal(
    <div
      className="modal-overlay"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div className={`modal modal-${size}`} role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <header className="modal-head">
          <div>
            <h2 id={titleId}>{title}</h2>
            {subtitle && <p>{subtitle}</p>}
          </div>
          <IconButton icon="x" label="Fechar" onClick={onClose} />
        </header>
        <div className="modal-body">{children}</div>
        {footer && <footer className="modal-foot">{footer}</footer>}
      </div>
    </div>,
    document.body,
  )
}

/* -------------------------------- EmptyState ------------------------------- */

export function EmptyState({
  icon = 'sparkles',
  title,
  description,
  action,
}: {
  icon?: IconName
  title: string
  description: string
  action?: ReactNode
}) {
  return (
    <div className="empty">
      <span className="empty-icon">
        <Icon name={icon} size={22} />
      </span>
      <h3>{title}</h3>
      <p>{description}</p>
      {action}
    </div>
  )
}

/* ------------------------------- MonthSwitcher ------------------------------ */

export function MonthSwitcher({
  month,
  onChange,
}: {
  month: string
  onChange: (month: string) => void
}) {
  const current = currentMonth()
  return (
    <div className="month-switcher">
      <button
        type="button"
        className="month-arrow"
        onClick={() => onChange(addMonths(month, -1))}
        aria-label="Mês anterior"
      >
        <Icon name="chevronLeft" size={17} />
      </button>
      <span className="month-label">
        <Icon name="calendar" size={15} />
        {monthLabel(month)}
      </span>
      <button
        type="button"
        className="month-arrow"
        onClick={() => onChange(addMonths(month, 1))}
        aria-label="Próximo mês"
      >
        <Icon name="chevronRight" size={17} />
      </button>
      {month !== current && (
        <button type="button" className="today-btn" onClick={() => onChange(current)}>
          Hoje
        </button>
      )}
    </div>
  )
}
