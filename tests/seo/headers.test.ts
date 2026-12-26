import { describe, expect, it } from 'vitest';
import nextConfig from '../../next.config';

/** BRP-39: only the official address may appear in search results. */
describe('response header rules', () => {
  it('ask search engines to stay away from every other host', async () => {
    const rules = await nextConfig.headers!();

    expect(rules).toContainEqual({
      source: '/:path*',
      missing: [{ type: 'host', value: 'www.byrachelpierce.com' }],
      headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }],
    });
  });

  it('still send the security headers from every host', async () => {
    const rules = await nextConfig.headers!();
    const security = rules.find((rule) =>
      rule.headers.some((header) => header.key === 'X-Content-Type-Options'),
    );

    expect(security).toEqual({
      source: '/:path*',
      headers: [
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        { key: 'X-Frame-Options', value: 'DENY' },
        { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        {
          key: 'Content-Security-Policy-Report-Only',
          value: expect.stringContaining("default-src 'self'"),
        },
      ],
    });
  });
});
