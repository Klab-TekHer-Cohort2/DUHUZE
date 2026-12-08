import { createElement } from 'react'
import { getServiceIcon } from '../../utils/icons'

interface ServiceIconProps {
  icon: string
  className?: string
}

export function ServiceIcon({ icon, className }: ServiceIconProps) {
  return createElement(getServiceIcon(icon), { className, 'aria-hidden': true })
}
