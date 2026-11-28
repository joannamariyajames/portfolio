import { House, Sparkles, Heart, Mail } from 'lucide-react'

export const PAGES = [
  { to: '/', label: 'Home', icon: House },
  { to: '/journey', label: 'Journey', icon: Sparkles },
  { to: '/interests', label: 'Interests', icon: Heart },
  { to: '/contact', label: 'Contact', icon: Mail },
] as const
