import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { localLighthouseEnv } from '../../scripts/lighthouse-local';
import nextConfig from '../../next.config';

const readJson = (path: string) => JSON.parse(readFileSync(path, 'utf8'));

describe('lighthouse config', () => {
  it('keeps reports on disk instead of uploading them publicly', () => {
    const { upload } = readJson('lighthouserc.json').ci;

    expect(upload).toEqual({ target: 'filesystem', outputDir: '.lighthouseci/reports' });
  });

  it('keeps the report directory out of git', () => {
    expect(readFileSync('.gitignore', 'utf8').split(/\r?\n/)).toContain('.lighthouseci/');
  });

  // BRP-39: Next puts a page's description and canonical in the <head> only for crawlers.
  it('audits pages as a crawler on a phone', () => {
    const { emulatedUserAgent } = readJson('lighthouserc.json').ci.collect.settings;

    expect(emulatedUserAgent).toContain('Chrome-Lighthouse');
    expect(emulatedUserAgent).toContain('Mobile');
    expect(emulatedUserAgent).toMatch(nextConfig.htmlLimitedBots!);
  });

  it('runs the local gate through the wrapper that pins the database', () => {
    expect(readJson('package.json').scripts.lighthouse).toBe('tsx scripts/lighthouse-local.ts');
  });

  it('overrides an ambient remote database with the local CI file', () => {
    const env = localLighthouseEnv({
      NODE_ENV: 'test',
      TURSO_DATABASE_URL: 'libsql://remote.example.invalid',
      TURSO_AUTH_TOKEN: 'placeholder',
    });

    expect(env.TURSO_DATABASE_URL).toBe('file:./ci.db');
    expect(env.TURSO_AUTH_TOKEN).toBe('');
  });
});
