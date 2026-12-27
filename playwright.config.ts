import { defineConfig, devices } from '@playwright/test';

/**
 * Minimal Playwright scaffold (Spec §7.1) — just enough for R2's
 * image-budget gate. The full e2e suite (collection browse/filter/paginate,
 * trail page, etc.) lands in R3.
 *
 * Iron Invariant 1: the web server never touches production Turso. Its env
 * is set explicitly below (a fresh `file:` DB seeded from the same
 * 20-painting fixture `npm run db:seed-ci` uses in CI) rather than inherited
 * from `.env.local`, whose TURSO_DATABASE_URL currently points at
 * production — Next.js never overwrites an already-set process env var from
 * a `.env` file, so this override is guaranteed to win.
 */

const PORT = 3100;
const BASE_URL = `http://localhost:${PORT}`;

// The same build over a larger catalogue, for collection-paging.spec.ts: the
// 20-painting fixture never fills one page of 24. That spec names this port.
const LARGE_PORT = 3101;

const SERVER_ENV = {
  TURSO_AUTH_TOKEN: '',
  AUTH_SECRET: 'e2e-only-not-a-real-secret',
  NEXTAUTH_URL: BASE_URL,
  // Empty, so a key in .env.local is never picked up and no test can send mail.
  RESEND_API_KEY: '',
  EMAIL_FROM: 'e2e@example.invalid',
  GALLERY_EMAIL: 'e2e-gallery@example.invalid',
};

export default defineConfig({
  testDir: './tests/e2e',
  timeout: 30_000,
  fullyParallel: false,
  use: {
    baseURL: BASE_URL,
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    // Chromium-based phone, so CI's `playwright install chromium` covers it.
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
  // Started in this order, each once the one before it answers, so the second
  // can serve the first one's build.
  webServer: [
    {
      command: `npm run db:seed-ci && npm run build && npx next start -p ${PORT}`,
      port: PORT,
      reuseExistingServer: false,
      timeout: 180_000,
      env: { ...SERVER_ENV, TURSO_DATABASE_URL: 'file:./e2e-test.db' },
    },
    {
      command: `npm run db:seed-ci && npx next start -p ${LARGE_PORT}`,
      port: LARGE_PORT,
      reuseExistingServer: false,
      timeout: 60_000,
      env: { ...SERVER_ENV, TURSO_DATABASE_URL: 'file:./e2e-large.db', SEED_COPIES: '4' },
    },
  ],
});
