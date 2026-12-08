import {
  Landmark,
  Leaf,
  ShieldCheck,
  Sprout,
  Store,
  Tractor,
  Truck,
  UsersRound,
  type LucideIcon,
} from 'lucide-react'

export const serviceIcons: Record<string, LucideIcon> = {
  seeds: Sprout,
  fertilizer: Leaf,
  equipment: Tractor,
  transport: Truck,
  markets: Store,
  finance: Landmark,
  insurance: ShieldCheck,
  support: UsersRound,
}

export function getServiceIcon(icon: string): LucideIcon {
  return serviceIcons[icon] ?? Sprout
}
