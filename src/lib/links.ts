/** Only these schemes ever reach an href. The database enforces the same rule. */
export function isSafeUrl(value: string): boolean {
  return /^(https?:\/\/[^\s]+|mailto:[^\s]+|tel:[+0-9 ()-]+)$/i.test(value)
}

export const isInternalPath = (value: string) => /^\/(?!\/)[^\s\\]*$/.test(value)

export const isWebUrl = (value: string) => {
  if (!/^https?:\/\/[^\s]+$/i.test(value)) return false
  try {
    return Boolean(new URL(value).hostname)
  } catch {
    return false
  }
}
