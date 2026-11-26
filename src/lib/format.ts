export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

export function formatDate(month: number | null, year: number | null): string | null {
  if (!month || !year) return null
  return `${MONTHS[month - 1]} ${year}`
}

export function formatShortDate(month: number | null, year: number | null): string | null {
  if (!month || !year) return null
  return `${MONTHS[month - 1].slice(0, 3)} ${year}`
}

export function slugify(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
}

export const pad = (n: number) => String(n).padStart(2, '0')
