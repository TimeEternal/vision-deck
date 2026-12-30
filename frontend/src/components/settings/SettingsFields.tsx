import React from 'react'

export interface SelectOption {
  value: string
  label: string
}

interface CheckboxCardFieldProps {
  label: string
  checked: boolean
  accentClass?: string
  onChange: (checked: boolean) => void
}

export const CheckboxCardField: React.FC<CheckboxCardFieldProps> = ({
  label,
  checked,
  accentClass = 'accent-sky-400',
  onChange,
}) => (
  <label className="flex items-center gap-2.5 cursor-pointer bg-white/5 rounded-xl px-3 py-2.5 border border-white/10">
    <input
      type="checkbox"
      checked={checked}
      onChange={(e) => onChange(e.target.checked)}
      className={`rounded ${accentClass}`}
    />
    <span className="text-xs text-white/85">{label}</span>
  </label>
)

interface SelectFieldProps {
  label: string
  value: string
  options: SelectOption[]
  compact?: boolean
  onChange: (value: string) => void
}

export const SelectField: React.FC<SelectFieldProps> = ({
  label,
  value,
  options,
  compact = true,
  onChange,
}) => (
  <label className="block">
    <span className="text-xs text-white/80">{label}</span>
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={`mt-1 w-full rounded-xl bg-slate-900/90 border border-white/15 px-3 py-2 text-white outline-none focus:border-sky-400 ${
        compact ? 'text-xs' : ''
      }`}
    >
      {options.map((opt) => (
        <option key={opt.value} value={opt.value}>
          {opt.label}
        </option>
      ))}
    </select>
  </label>
)

interface NumberFieldProps {
  label: string
  value: number
  min: number
  max: number
  compact?: boolean
  onChange: (value: number) => void
}

export const NumberField: React.FC<NumberFieldProps> = ({
  label,
  value,
  min,
  max,
  compact = true,
  onChange,
}) => (
  <label className="block">
    <span className="text-xs text-white/80">{label}</span>
    <input
      type="number"
      min={min}
      max={max}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      className={`mt-1 w-full rounded-xl bg-white/10 border border-white/15 px-3 py-2 text-white outline-none focus:border-sky-400 ${
        compact ? 'text-xs' : ''
      }`}
    />
  </label>
)

interface RangeFieldProps {
  label: string
  value: number
  min: number
  max: number
  accentClass?: string
  onChange: (value: number) => void
}

export const RangeField: React.FC<RangeFieldProps> = ({
  label,
  value,
  min,
  max,
  accentClass = 'accent-sky-400',
  onChange,
}) => (
  <label className="block">
    <span className="text-xs text-white/80">{label}</span>
    <input
      type="range"
      min={min}
      max={max}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      className={`mt-2.5 w-full ${accentClass}`}
    />
  </label>
)

interface TextFieldProps {
  label: string
  value: string
  type?: 'text' | 'password'
  onChange: (value: string) => void
}

export const TextField: React.FC<TextFieldProps> = ({
  label,
  value,
  type = 'text',
  onChange,
}) => (
  <label className="block">
    <span className="text-xs text-white/80">{label}</span>
    <input
      type={type}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="mt-1 w-full rounded-xl bg-white/10 border border-white/15 px-3 py-2 text-white outline-none focus:border-sky-400"
    />
  </label>
)
