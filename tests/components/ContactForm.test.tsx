// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ContactForm } from '@/components/contact/ContactForm';
import type { ContactResult } from '@/lib/contact/form';

const submit = vi.hoisted(() => vi.fn());
vi.mock('@/lib/contact/submit', () => ({ submitContactForm: submit }));

const THANKS = 'Thank you. We have your message, and we reply within a few days.';
const button = () => screen.getByRole('button') as HTMLButtonElement;
const field = (label: string) => screen.getByLabelText(label) as HTMLInputElement;

beforeEach(() => {
  submit.mockReset();
  submit.mockResolvedValue({ status: 'sent' } satisfies ContactResult);
});
afterEach(cleanup);

describe('ContactForm fields', () => {
  it('contact: name, email and message, all required', () => {
    render(<ContactForm variant="contact" page="/contact" />);
    for (const label of ['Name', 'Email', 'Message']) expect(field(label).required).toBe(true);
    expect(field('Email').type).toBe('email');
    expect(screen.queryByLabelText('Idea or subject')).toBeNull();
  });

  it('commission: adds a required subject and three optional fields', () => {
    render(<ContactForm variant="commission" page="/custom" />);
    for (const label of ['Name', 'Email', 'Idea or subject', 'Message']) {
      expect(field(label).required).toBe(true);
    }
    for (const label of ['Size wanted', 'Needed by', 'Rough budget']) {
      expect(field(`${label} (optional)`).required).toBe(false);
    }
  });

  it('keeps the spam trap away from the keyboard and from screen readers', () => {
    render(<ContactForm variant="contact" page="/contact" />);
    const trap = field('Website');
    expect(trap.tabIndex).toBe(-1);
    expect(trap.autocomplete).toBe('off');
    expect(trap.closest('[aria-hidden="true"]')).not.toBeNull();
  });
});

describe('ContactForm sending', () => {
  it.each([
    ['contact', '/'],
    ['commission', '/custom'],
  ] as const)('%s: sends what was typed, then thanks the visitor', async (variant, page) => {
    let finish: (result: ContactResult) => void = () => {};
    submit.mockReturnValue(new Promise<ContactResult>((resolve) => (finish = resolve)));
    render(<ContactForm variant={variant} page={page} />);
    fireEvent.change(field('Name'), { target: { value: 'Test Visitor' } });
    expect(button().disabled).toBe(false);
    fireEvent.click(button());

    await waitFor(() => expect(button().disabled).toBe(true));
    const sent: FormData = submit.mock.calls[0][0];
    expect(sent.get('name')).toBe('Test Visitor');
    expect(sent.get('kind')).toBe(variant);
    expect(sent.get('page')).toBe(page);
    expect(Number(sent.get('startedAt'))).toBeGreaterThan(0);
    expect(Number(sent.get('sentAt'))).toBeGreaterThanOrEqual(Number(sent.get('startedAt')));

    finish({ status: 'sent' });
    const thanks = await screen.findByText(THANKS);
    expect(document.activeElement).toBe(thanks);
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('ties each error to its field, goes to the first one and keeps what was typed', async () => {
    submit.mockResolvedValue({
      status: 'invalid',
      errors: { email: 'Please enter a valid email address.' },
    } satisfies ContactResult);
    render(<ContactForm variant="contact" page="/contact" />);
    fireEvent.change(field('Email'), { target: { value: 'nope' } });
    fireEvent.click(button());

    const error = await screen.findByText('Please enter a valid email address.');
    const email = field('Email');
    expect(email.getAttribute('aria-invalid')).toBe('true');
    expect(email.getAttribute('aria-describedby')).toBe(error.id);
    expect(document.activeElement).toBe(email);
    expect(email.value).toBe('nope');
    expect(field('Name').hasAttribute('aria-invalid')).toBe(false);
    expect(
      screen.getByText('Please check the marked fields.').closest('[aria-live="polite"]'),
    ).not.toBeNull();
  });

  it('shows the wait-a-few-minutes line and lets the visitor try again', async () => {
    submit.mockResolvedValue({ status: 'rate_limited' } satisfies ContactResult);
    render(<ContactForm variant="contact" page="/contact" />);
    fireEvent.click(button());
    await screen.findByText(
      'You have sent a few messages in a row. Please wait a few minutes and try again.',
    );
    expect(button().disabled).toBe(false);
  });

  it('says so when the request itself fails', async () => {
    submit.mockRejectedValue(new Error('offline'));
    render(<ContactForm variant="contact" page="/contact" />);
    fireEvent.click(button());
    await screen.findByText('Your message could not be sent. Please try again.');
    expect(button().disabled).toBe(false);
  });
});
