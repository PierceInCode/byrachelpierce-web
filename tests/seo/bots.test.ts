import { describe, expect, it } from 'vitest';
import { HTML_LIMITED_BOT_UA_RE } from 'next/dist/shared/lib/router/utils/html-bots';
import nextConfig from '../../next.config';

/** BRP-39: crawlers get the canonical in the <head>; visitors' pages are unchanged. */
describe('crawlers that get their metadata in the head', () => {
  const bots = nextConfig.htmlLimitedBots!;

  it.each([
    'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
    'Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)',
    'DuckDuckBot/1.1; (+http://duckduckgo.com/duckduckbot.html)',
    'Mozilla/5.0 (compatible; Applebot/0.1; +http://www.apple.com/go/applebot)',
    'Mozilla/5.0 (compatible; YandexBot/3.0; +http://yandex.com/bots)',
    'Mozilla/5.0 (compatible; Baiduspider/2.0; +http://www.baidu.com/search/spider.html)',
  ])('include %s', (userAgent) => {
    expect(userAgent).toMatch(bots);
  });

  it("keep every entry of Next's own list", () => {
    const entries = bots.source.split('|');
    for (const entry of HTML_LIMITED_BOT_UA_RE.source.split('|')) expect(entries).toContain(entry);
  });

  it.each([
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36',
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
  ])('leave out the visitor %s', (userAgent) => {
    expect(userAgent).not.toMatch(bots);
  });
});
