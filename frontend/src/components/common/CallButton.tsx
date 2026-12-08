import { Phone } from 'lucide-react'
import { Link } from 'react-router-dom'
import { buttonStyles, type ButtonSize, type ButtonVariant } from './buttonStyles'

interface CallButtonProps {
  label?: string
  size?: ButtonSize
  variant?: ButtonVariant
  className?: string
}

export function CallButton({
  label = 'Call DUHUZE',
  size = 'md',
  variant = 'primary',
  className = '',
}: CallButtonProps) {
  return (
    <Link
      to="/call"
      className={`${buttonStyles(variant, size)} ${className}`}
    >
      <Phone className="h-4 w-4" aria-hidden="true" />
      {label}
    </Link>
  )
}
