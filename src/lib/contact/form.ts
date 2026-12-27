/**
 * What the contact and commission forms accept, shared by the form component
 * and the server action behind it (./submit.ts). No database or mail here, so
 * the browser can load it.
 */

export type ContactKind = 'contact' | 'commission';

/** The pages that carry a form. */
const CONTACT_PAGES = ['/', '/contact', '/custom'] as const;
export type ContactPage = (typeof CONTACT_PAGES)[number];

/** Longest text each field takes. */
export const MAX_LENGTH = {
  name: 100,
  email: 200,
  subject: 200,
  sizeWanted: 200,
  neededBy: 200,
  budget: 200,
  message: 4000,
} as const;
export type ContactField = keyof typeof MAX_LENGTH;

const MIN_MESSAGE_LENGTH = 10;

export interface ContactMessage {
  kind: ContactKind;
  page: ContactPage;
  name: string;
  email: string;
  message: string;
  /** Commission form only, as are the three below; null when left blank. */
  subject: string | null;
  sizeWanted: string | null;
  neededBy: string | null;
  budget: string | null;
}

export type FieldErrors = Partial<Record<ContactField, string>>;

export type ContactResult =
  | { status: 'sent' }
  | { status: 'invalid'; errors: FieldErrors }
  | { status: 'rate_limited' }
  | { status: 'failed' };

/** The hidden field people never see; whoever fills it in is a program. */
export const TRAP_FIELD = 'website';

// Plausible, not proven: something@something.tld with no spaces, and none of
// the characters that would make a mail header read it as more than one address.
const EMAIL = /^[^\s@<>,;"]+@[^\s@<>,;"]+\.[^\s@<>,;".]+$/;

function text(form: FormData, field: string): string {
  const value = form.get(field);
  return typeof value === 'string' ? value.replace(/\r\n?/g, '\n').trim() : '';
}

/** A one-line field: line breaks and runs of spaces become one space. */
const line = (form: FormData, field: ContactField): string =>
  text(form, field).replace(/\s+/g, ' ');

/**
 * The message a form holds, or what is wrong with it. Null means it did not
 * come from one of our forms: its kind or page is unknown.
 */
export function readContactForm(
  form: FormData,
): { message: ContactMessage } | { errors: FieldErrors } | null {
  const kind = text(form, 'kind');
  const page = CONTACT_PAGES.find((path) => path === text(form, 'page'));
  if ((kind !== 'contact' && kind !== 'commission') || !page) return null;

  const commissionLine = (field: ContactField): string | null =>
    kind === 'commission' ? line(form, field) || null : null;
  const message: ContactMessage = {
    kind,
    page,
    name: line(form, 'name'),
    email: line(form, 'email'),
    message: text(form, 'message'),
    subject: commissionLine('subject'),
    sizeWanted: commissionLine('sizeWanted'),
    neededBy: commissionLine('neededBy'),
    budget: commissionLine('budget'),
  };

  const errors: FieldErrors = {};
  if (!message.name) errors.name = 'Please enter your name.';
  if (!EMAIL.test(message.email)) errors.email = 'Please enter a valid email address.';
  if (kind === 'commission' && !message.subject) {
    errors.subject = 'Please enter your idea or subject.';
  }
  if (message.message.length < MIN_MESSAGE_LENGTH) {
    errors.message = `Please write at least ${MIN_MESSAGE_LENGTH} characters.`;
  }
  for (const field of Object.keys(MAX_LENGTH) as ContactField[]) {
    if ((message[field]?.length ?? 0) > MAX_LENGTH[field]) {
      errors[field] = `Please use at most ${MAX_LENGTH[field]} characters.`;
    }
  }
  return Object.keys(errors).length > 0 ? { errors } : { message };
}
