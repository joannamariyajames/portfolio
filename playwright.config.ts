import { defineConfig } from '@playwright/test'

// Two builds of the real app: one without a backend (starter content) and one
// pointed at the local test double. Uses the installed Google Chrome.
const backend = 'VITE_SUPABASE_URL=http://localhost:54399 VITE_SUPABASE_ANON_KEY=test-anon-key'
const none = 'VITE_SUPABASE_URL= VITE_SUPABASE_ANON_KEY='

export default defineConfig({
  testDir: 'tests/e2e',
  workers: 1,
  timeout: 60_000,
  reporter: [['list']],
  use: { channel: process.env.PW_CHANNEL ?? 'chrome', viewport: { width: 1440, height: 900 }, trace: 'retain-on-failure' },
  projects: [
    { name: 'public', testMatch: /public\.spec\.ts/, use: { baseURL: 'http://localhost:4310' } },
    { name: 'admin', testMatch: /admin\.spec\.ts/, use: { baseURL: 'http://localhost:4311' } },
  ],
  webServer: [
    { command: 'node tests/support/fake-supabase.mjs', url: 'http://localhost:54399/health', reuseExistingServer: false },
    { command: `${none} npx vite build --outDir dist-e2e/public && npx vite preview --outDir dist-e2e/public --port 4310 --strictPort`, url: 'http://localhost:4310', reuseExistingServer: false },
    { command: `${backend} npx vite build --outDir dist-e2e/admin && npx vite preview --outDir dist-e2e/admin --port 4311 --strictPort`, url: 'http://localhost:4311', reuseExistingServer: false },
  ],
})
