import { describe, expect, it } from 'vitest'
import { projectUrl } from '../../src/lib/env'

describe('Supabase project address', () => {
  it.each(['https://abc.supabase.co', 'https://abc.supabase.co/', ' https://abc.supabase.co/rest/v1/ ', 'https://abc.supabase.co/auth/v1'])('reads %s as the project origin', (input) => {
    expect(projectUrl(input)).toBe('https://abc.supabase.co')
  })
  it('keeps a local port and rejects what is not a web address', () => {
    expect(projectUrl('http://localhost:54399')).toBe('http://localhost:54399')
    for (const bad of ['', 'abc.supabase.co', 'javascript:alert(1)']) expect(projectUrl(bad)).toBe('')
  })
})
