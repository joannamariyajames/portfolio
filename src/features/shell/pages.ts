import { House, Sparkles, Heart } from 'lucide-react'

export const PAGES = [
  { to: '/', label: 'Home', icon: House },
  { to: '/journey', label: 'Journey', icon: Sparkles },
  { to: '/interests', label: 'Interests', icon: Heart },
] as const
