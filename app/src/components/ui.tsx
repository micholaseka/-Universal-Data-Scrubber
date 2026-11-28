import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes } from 'react'

export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ')
}

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'subtle'

const BUTTON_STYLES: Record<ButtonVariant, string> = {
  primary: 'bg-zinc-900 text-white hover:bg-zinc-800 shadow-xs active:bg-zinc-950 disabled:bg-zinc-200 disabled:text-zinc-400',
  secondary: 'bg-white text-zinc-700 border border-zinc-200 hover:bg-zinc-50 hover:border-zinc-300 shadow-xs active:bg-zinc-100 disabled:bg-zinc-50 disabled:text-zinc-300 disabled:border-zinc-100',
  subtle: 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200 hover:text-zinc-900 active:bg-zinc-300 disabled:opacity-40',
  ghost: 'bg-transparent text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 active:bg-zinc-200 disabled:text-zinc-300',
  danger: 'bg-red-600 text-white hover:bg-red-700 active:bg-red-800 shadow-xs disabled:bg-red-200',
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  size?: 'xs' | 'sm' | 'md' | 'lg'
}

export function Button({ variant = 'primary', size = 'md', className, type = 'button', ...props }: ButtonProps) {
  const sizes = {
    xs: 'px-2 py-1 text-[11px] gap-1 rounded-md font-medium',
    sm: 'px-2.5 py-1.5 text-xs gap-1.5 rounded-md font-medium',
    md: 'px-3.5 py-2 text-xs gap-2 rounded-lg font-medium',
    lg: 'px-4 py-2.5 text-sm gap-2 rounded-lg font-medium',
  }

  return (
    <button
      type={type}
      className={cx(
        'inline-flex items-center justify-center font-medium transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900 disabled:cursor-not-allowed select-none',
        sizes[size],
        BUTTON_STYLES[variant],
        className,
      )}
      {...props}
    />
  )
}

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cx('rounded-2xl border border-zinc-200/80 bg-white shadow-xs', className)}>{children}</div>
}

export function Select({ className, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={cx(
        'w-full appearance-none rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs text-zinc-800 transition-colors focus:border-zinc-900 focus:outline-none focus:ring-1 focus:ring-zinc-900 disabled:bg-zinc-50 disabled:text-zinc-400',
        className,
      )}
      {...props}
    />
  )
}

export function TextInput({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cx(
        'rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs text-zinc-800 placeholder:text-zinc-400 transition-colors focus:border-zinc-900 focus:outline-none focus:ring-1 focus:ring-zinc-900',
        className,
      )}
      {...props}
    />
  )
}

export function Checkbox({
  label,
  checked,
  onChange,
  disabled,
}: {
  label: ReactNode
  checked: boolean
  onChange: (checked: boolean) => void
  disabled?: boolean
}) {
  return (
    <label className={cx('flex cursor-pointer items-center gap-2 text-xs text-zinc-600 select-none', disabled && 'cursor-not-allowed opacity-50')}>
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
        className="size-3.5 rounded border-zinc-300 text-zinc-900 accent-zinc-900 focus:ring-0"
      />
      <span>{label}</span>
    </label>
  )
}

export function Badge({
  tone = 'zinc',
  size = 'sm',
  children,
}: {
  tone?: 'zinc' | 'emerald' | 'amber' | 'red' | 'indigo'
  size?: 'xs' | 'sm'
  children: ReactNode
}) {
  const tones = {
    zinc: 'bg-zinc-100 text-zinc-700 border-zinc-200/60',
    emerald: 'bg-emerald-50 text-emerald-700 border-emerald-200/60',
    amber: 'bg-amber-50 text-amber-800 border-amber-200/60',
    red: 'bg-red-50 text-red-700 border-red-200/60',
    indigo: 'bg-indigo-50 text-indigo-700 border-indigo-200/60',
  }
  const sizes = {
    xs: 'px-1.5 py-0.5 text-[10px]',
    sm: 'px-2 py-0.5 text-[11px]',
  }
  return <span className={cx('inline-flex items-center gap-1 rounded-full border font-medium tabular-nums', sizes[size], tones[tone])}>{children}</span>
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: ReactNode
  title: string
  description?: string
  action?: ReactNode
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 px-6 py-14 text-center">
      {icon && <div className="text-zinc-400 mb-1">{icon}</div>}
      <p className="text-sm font-semibold text-zinc-800">{title}</p>
      {description && <p className="max-w-md text-xs leading-relaxed text-zinc-500">{description}</p>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  )
}

export function Spinner({ label }: { label?: string }) {
  return (
    <span className="inline-flex items-center gap-2 text-xs text-zinc-500">
      <span className="size-3.5 animate-spin rounded-full border-2 border-zinc-200 border-t-zinc-800" />
      {label}
    </span>
  )
}

export function Tabs<T extends string>({
  tabs,
  active,
  onChange,
  className,
}: {
  tabs: Array<{ id: T; label: string; badge?: number | string; icon?: ReactNode }>
  active: T
  onChange: (id: T) => void
  className?: string
}) {
  return (
    <div className={cx('inline-flex items-center gap-1 rounded-xl bg-zinc-100/90 p-1 text-xs select-none', className)}>
      {tabs.map((tab) => {
        const isSelected = active === tab.id
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => onChange(tab.id)}
            className={cx(
              'flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-medium transition-all',
              isSelected
                ? 'bg-white text-zinc-900 shadow-xs font-semibold'
                : 'text-zinc-500 hover:text-zinc-800 hover:bg-zinc-200/50',
            )}
          >
            {tab.icon}
            <span>{tab.label}</span>
            {tab.badge !== undefined && (
              <span
                className={cx(
                  'rounded-full px-1.5 py-0.2 text-[10px] tabular-nums font-semibold',
                  isSelected ? 'bg-zinc-900 text-white' : 'bg-zinc-200 text-zinc-600',
                )}
              >
                {tab.badge}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}
