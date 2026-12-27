'use client';

/**
 * The contact form, on the home page's Contact panel and the Contact page, and
 * the commission form on the Commissions page. All of them send to
 * submitContactForm.
 */

import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import {
  MAX_LENGTH,
  TRAP_FIELD,
  type ContactField,
  type ContactKind,
  type ContactPage,
  type ContactResult,
} from '@/lib/contact/form';
import { submitContactForm } from '@/lib/contact/submit';
import './contact.css';

interface Field {
  name: ContactField;
  label: string;
  type?: 'email';
  autoComplete?: string;
  rows?: number;
  optional?: boolean;
}

const NAME: Field = { name: 'name', label: 'Name', autoComplete: 'name' };
const EMAIL: Field = { name: 'email', label: 'Email', type: 'email', autoComplete: 'email' };
const MESSAGE: Field = { name: 'message', label: 'Message', rows: 3 };

const FIELDS: Record<ContactKind, Field[]> = {
  contact: [NAME, EMAIL, MESSAGE],
  commission: [
    NAME,
    EMAIL,
    { name: 'subject', label: 'Idea or subject' },
    { name: 'sizeWanted', label: 'Size wanted', optional: true },
    { name: 'neededBy', label: 'Needed by', optional: true },
    { name: 'budget', label: 'Rough budget', optional: true },
    MESSAGE,
  ],
};

const FORM_ERRORS: Partial<Record<ContactResult['status'], string>> = {
  invalid: 'Please check the marked fields.',
  rate_limited: 'You have sent a few messages in a row. Please wait a few minutes and try again.',
  failed: 'Your message could not be sent. Please try again.',
};

export function ContactForm({ variant, page }: { variant: ContactKind; page: ContactPage }) {
  const id = useId();
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<ContactResult | null>(null);
  const shownAt = useRef(0);
  const form = useRef<HTMLFormElement>(null);
  const thanks = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    shownAt.current = Date.now();
  }, []);

  // The button lost focus while it was disabled, so put focus where the answer is.
  useEffect(() => {
    if (!result) return;
    const next =
      result.status === 'sent'
        ? thanks.current
        : form.current?.querySelector<HTMLElement>('[aria-invalid="true"], [type="submit"]');
    next?.focus();
  }, [result]);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending) return;
    const data = new FormData(event.currentTarget);
    data.set('startedAt', String(shownAt.current));
    data.set('sentAt', String(Date.now()));
    setSending(true);
    try {
      setResult(await submitContactForm(data));
    } catch {
      // The request itself failed, for example with no connection.
      setResult({ status: 'failed' });
    } finally {
      setSending(false);
    }
  }

  if (result?.status === 'sent') {
    return (
      <p className="contact-thanks" ref={thanks} role="status" tabIndex={-1}>
        Thank you. We have your message, and we reply within a few days.
      </p>
    );
  }

  const errors = result?.status === 'invalid' ? result.errors : {};

  // noValidate: the server's answer is the one set of messages, shown by the fields.
  // method="post": sent before the page's script is ready, nothing typed lands in the address.
  return (
    <form className="contact-form" ref={form} method="post" noValidate onSubmit={onSubmit}>
      <input type="hidden" name="kind" value={variant} />
      <input type="hidden" name="page" value={page} />

      {FIELDS[variant].map(({ name, label, rows, optional, ...input }) => {
        const error = errors[name];
        const shared = {
          id: `${id}-${name}`,
          name,
          required: !optional,
          maxLength: MAX_LENGTH[name],
          'aria-invalid': error ? true : undefined,
          'aria-describedby': error ? `${id}-${name}-error` : undefined,
        };
        return (
          <div className="contact-field" key={name}>
            <label htmlFor={shared.id}>
              {label}
              {optional && ' (optional)'}
            </label>
            {rows ? <textarea {...shared} rows={rows} /> : <input {...shared} {...input} />}
            {error && (
              <p className="contact-error" id={shared['aria-describedby']}>
                {error}
              </p>
            )}
          </div>
        );
      })}

      {/* Spam trap: people never see or reach it. */}
      <div className="contact-trap" aria-hidden="true">
        <label htmlFor={`${id}-trap`}>Website</label>
        <input id={`${id}-trap`} name={TRAP_FIELD} tabIndex={-1} autoComplete="off" />
      </div>

      <button className="contact-submit" type="submit" disabled={sending}>
        {sending ? 'Sending…' : 'Send message'}
      </button>
      <p className="contact-status" aria-live="polite">
        {!sending && result && FORM_ERRORS[result.status]}
      </p>
    </form>
  );
}
