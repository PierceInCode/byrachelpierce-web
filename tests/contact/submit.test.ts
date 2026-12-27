import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { setupTestDb } from '../helpers/db';

// Never the real mail library (CLAUDE.md iron rule 4).
const { sendMock, resendMock } = vi.hoisted(() => ({ sendMock: vi.fn(), resendMock: vi.fn() }));
vi.mock('resend', () => ({
  Resend: class {
    emails = { send: sendMock };
    constructor(key?: string) {
      resendMock(key);
    }
  },
}));

let submitContactForm: (typeof import('@/lib/contact/submit'))['submitContactForm'];
let db: (typeof import('@/db'))['db'];
let contactMessages: (typeof import('@/db/schema'))['contactMessages'];

const NOW = new Date('2026-12-26T15:00:00Z');
const GALLERY = 'gallery@example.test';

function form(fields: Record<string, string> = {}): FormData {
  const data = new FormData();
  const all = {
    kind: 'contact',
    page: '/contact',
    name: 'Test Visitor',
    email: 'visitor@example.test',
    message: 'Hello, is the gallery open?',
    website: '',
    startedAt: '1000',
    sentAt: '9000',
    ...fields,
  };
  for (const [name, value] of Object.entries(all)) data.set(name, value);
  return data;
}

const COMMISSION = {
  kind: 'commission',
  page: '/custom',
  subject: 'Our dog on the beach',
  sizeWanted: '24 x 36',
  neededBy: 'June',
  budget: 'About $500',
};

const stored = () => db.select().from(contactMessages);
const galleryCopy = () => sendMock.mock.calls[0][0];

beforeAll(async () => {
  await setupTestDb();
  vi.stubEnv('EMAIL_FROM', 'site@example.test');
  ({ submitContactForm } = await import('@/lib/contact/submit'));
  ({ db } = await import('@/db'));
  ({ contactMessages } = await import('@/db/schema'));
});

beforeEach(async () => {
  await db.delete(contactMessages);
  vi.clearAllMocks();
  vi.useFakeTimers({ toFake: ['Date'], now: NOW });
  vi.stubEnv('RESEND_API_KEY', 'not-a-real-key');
  vi.stubEnv('GALLERY_EMAIL', GALLERY);
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  vi.spyOn(console, 'error').mockImplementation(() => {});
  sendMock.mockResolvedValue({ data: { id: 'test-id' }, error: null });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe('a good message', () => {
  it('is stored with its details and marked emailed', async () => {
    expect(await submitContactForm(form({ email: 'Visitor@Example.test' }))).toEqual({
      status: 'sent',
    });
    const [row] = await stored();
    expect(row).toMatchObject({
      kind: 'contact',
      page: '/contact',
      name: 'Test Visitor',
      email: 'Visitor@Example.test',
      message: 'Hello, is the gallery open?',
      subject: null,
      budget: null,
      status: 'emailed',
      error: null,
      createdAt: NOW,
    });
    expect(row.id).toMatch(/^[0-9a-f-]{36}$/);
    // sha256 of visitor@example.test, whatever case it was typed in.
    const { createHash } = await import('node:crypto');
    expect(row.senderHash).toBe(createHash('sha256').update('visitor@example.test').digest('hex'));
  });

  it('is in the store before the email goes out', async () => {
    const seen: string[] = [];
    sendMock.mockImplementation(async () => {
      seen.push(...(await stored()).map((row) => row.status));
      return { data: { id: 'test-id' }, error: null };
    });
    await submitContactForm(form());
    expect(seen).toEqual(['stored']);
  });

  it('emails the gallery alone, with replies going to the sender', async () => {
    await submitContactForm(form());
    expect(sendMock).toHaveBeenCalledTimes(1);
    expect(galleryCopy()).toMatchObject({
      from: 'by Rachel Pierce <site@example.test>',
      to: [GALLERY],
      replyTo: 'visitor@example.test',
      subject: 'New message from Test Visitor',
    });
  });

  it('a commission keeps and mails its extra fields', async () => {
    await submitContactForm(form(COMMISSION));
    expect((await stored())[0]).toMatchObject(COMMISSION);
    const copy = galleryCopy();
    expect(copy.subject).toBe('New commission inquiry from Test Visitor');
    for (const value of ['Our dog on the beach', '24 x 36', 'June', 'About $500', 'Hello, is']) {
      expect(copy.text).toContain(value);
    }
  });

  it('a line break in the name cannot reach the subject line', async () => {
    await submitContactForm(form({ name: 'Test\r\nBcc: someone@example.test' }));
    expect(galleryCopy().subject).toBe('New message from Test Bcc: someone@example.test');
  });
});

describe('validation', () => {
  it.each([
    ['name', { name: '  ' }],
    ['name', { name: 'x'.repeat(101) }],
    ['email', { email: 'not-an-address' }],
    ['email', { email: 'a@example.test,b@example.test' }],
    ['email', { email: `${'x'.repeat(200)}@example.test` }],
    ['message', { message: 'Too short' }],
    ['message', { message: 'x'.repeat(4001) }],
    ['subject', { ...COMMISSION, subject: '' }],
    ['budget', { ...COMMISSION, budget: 'x'.repeat(201) }],
  ])('refuses a bad %s and stores nothing', async (field, fields) => {
    const result = await submitContactForm(form(fields));
    expect(result.status).toBe('invalid');
    expect(Object.keys((result as { errors: object }).errors)).toEqual([field]);
    expect(await stored()).toEqual([]);
    expect(sendMock).not.toHaveBeenCalled();
  });

  it('accepts a commission without its optional fields', async () => {
    const fields = { ...COMMISSION, sizeWanted: '', neededBy: '', budget: '' };
    expect(await submitContactForm(form(fields))).toEqual({ status: 'sent' });
    expect((await stored())[0]).toMatchObject({ sizeWanted: null, neededBy: null, budget: null });
  });

  it.each<Record<string, string>>([
    { kind: 'other' },
    { page: '/elsewhere' },
    { startedAt: '' },
    { sentAt: 'soon' },
  ])('says plainly that %j was not sent', async (fields) => {
    expect(await submitContactForm(form(fields))).toEqual({ status: 'failed' });
    expect(await stored()).toEqual([]);
  });
});

describe('spam', () => {
  it.each([
    ['the hidden field is filled', { website: 'https://spam.example.test' }],
    ['it arrives in under 3 seconds', { startedAt: '1000', sentAt: '3999' }],
  ])('answers as if sent but stores and mails nothing when %s', async (_, fields) => {
    expect(await submitContactForm(form(fields))).toEqual({ status: 'sent' });
    expect(await stored()).toEqual([]);
    expect(sendMock).not.toHaveBeenCalled();
  });

  it('refuses the 4th message in 10 minutes from one address, then lets it write again', async () => {
    for (const email of ['a@example.test', 'A@example.test', 'a@EXAMPLE.test']) {
      expect(await submitContactForm(form({ email }))).toEqual({ status: 'sent' });
    }
    sendMock.mockClear();
    expect(await submitContactForm(form({ email: 'a@example.test' }))).toEqual({
      status: 'rate_limited',
    });
    expect(await stored()).toHaveLength(3);
    expect(sendMock).not.toHaveBeenCalled();

    expect(await submitContactForm(form({ email: 'b@example.test' }))).toEqual({ status: 'sent' });
    vi.setSystemTime(NOW.getTime() + 10 * 60 * 1000 + 1000);
    expect(await submitContactForm(form({ email: 'a@example.test' }))).toEqual({ status: 'sent' });
  });
});

describe('when email cannot go out', () => {
  it('a rejected mail call marks the row email_failed; the visitor still sees success', async () => {
    sendMock.mockRejectedValue(new Error('mail service down'));
    expect(await submitContactForm(form())).toEqual({ status: 'sent' });
    const [row] = await stored();
    expect(row.status).toBe('email_failed');
    expect(row.error).toBe('mail service down');
  });

  it('a refused email marks it too, with the reason', async () => {
    sendMock.mockResolvedValue({ data: null, error: { message: 'domain not verified' } });
    expect(await submitContactForm(form())).toEqual({ status: 'sent' });
    expect((await stored())[0]).toMatchObject({
      status: 'email_failed',
      error: 'domain not verified',
    });
  });

  it.each(['RESEND_API_KEY', 'GALLERY_EMAIL'])(
    'with no %s, stores the message, says why once and never touches the mail library',
    async (setting) => {
      vi.stubEnv(setting, '');
      expect(await submitContactForm(form())).toEqual({ status: 'sent' });
      const line = `${setting} not set; gallery notification skipped`;
      expect((await stored())[0]).toMatchObject({ status: 'stored', error: line });
      expect(vi.mocked(console.warn).mock.calls).toEqual([[line]]);
      expect(resendMock).not.toHaveBeenCalled();
      expect(sendMock).not.toHaveBeenCalled();
    },
  );
});

it('when the store fails, says so, sends nothing and logs none of the visitor’s details', async () => {
  vi.spyOn(db, 'insert').mockImplementation(() => {
    throw new Error('Failed query: insert … params: visitor@example.test', {
      cause: new Error('no such table: contact_messages'),
    });
  });
  expect(await submitContactForm(form())).toEqual({ status: 'failed' });
  expect(sendMock).not.toHaveBeenCalled();
  const logged = String(vi.mocked(console.error).mock.calls);
  expect(logged).toContain('no such table: contact_messages');
  expect(logged).not.toContain('visitor@example.test');
});
