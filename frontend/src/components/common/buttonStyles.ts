export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger'
export type ButtonSize = 'sm' | 'md' | 'lg'

export function buttonStyles(variant: ButtonVariant = 'primary', size: ButtonSize = 'md'): string {
  const base =
    'focus-ring inline-flex items-center justify-center gap-2 rounded-md font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50'

  const sizes: Record<ButtonSize, string> = {
    sm: 'px-3 py-2 text-xs',
    md: 'px-4 py-2.5 text-sm',
    lg: 'px-5 py-3 text-sm sm:text-base',
  }

  const variants: Record<ButtonVariant, string> = {
    primary: 'bg-brand-800 text-white hover:bg-brand-950',
    secondary: 'bg-brand-100 text-brand-950 hover:bg-brand-200',
    outline: 'border border-line-200 bg-white text-ink-800 hover:border-brand-700 hover:text-brand-900',
    ghost: 'text-ink-600 hover:bg-sand-100 hover:text-ink-950',
    danger: 'border border-red-200 bg-red-50 text-red-700 hover:bg-red-100',
  }

  return `${base} ${sizes[size]} ${variants[variant]}`
}
