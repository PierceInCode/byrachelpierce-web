// M3 gate: the real domain serves the site from Vercel (Spec §10.2's curl check,
// made a probe). www is the official address: it returns 200 with a Vercel
// signature header, and the bare address forwards to the same path on www in one
// permanent hop.
const APEX = 'https://byrachelpierce.com';
const WWW = 'https://www.byrachelpierce.com';
const PATHS = ['/', '/collection'];
const fails = [];

const get = (url) => fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(30000) });

for (const path of PATHS) {
  const bare = APEX + path;
  const official = WWW + path;

  try {
    const r = await get(bare);
    const loc = r.headers.get('location') || '';
    console.log(`${bare}: ${r.status} -> ${loc || '(no location)'}`);
    if (![301, 308].includes(r.status) || !loc || new URL(loc, bare).href !== official)
      fails.push(`${bare} does not forward to ${official} (status ${r.status}, location ${loc})`);
  } catch (e) {
    fails.push(`${bare} fetch failed: ${e.message}`);
  }

  try {
    const w = await get(official);
    const vercel =
      w.headers.get('server')?.toLowerCase().includes('vercel') || w.headers.has('x-vercel-id');
    console.log(`${official}: ${w.status}, vercel-served: ${vercel}`);
    if (w.status !== 200) fails.push(`${official} status ${w.status}`);
    if (!vercel) fails.push(`no Vercel signature header on ${official}`);
  } catch (e) {
    fails.push(`${official} fetch failed: ${e.message}`);
  }
}

if (fails.length) {
  console.error('DOMAIN FAIL:\n- ' + fails.join('\n- '));
  process.exit(1);
}
console.log('DOMAIN OK');
