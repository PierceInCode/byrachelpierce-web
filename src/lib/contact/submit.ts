'use server';

/**
 * The one place every contact and commission form sends to: check the fields,
 * turn spam away, store the message, then email it to the gallery.
 */

import { createHash } from 'node:crypto';
import { and, count, eq, gte } from 'drizzle-orm';
import { db } from '@/db';
import { contactMessages } from '@/db/schema';
import { sendGalleryCopy } from './emails';
import { readContactForm, TRAP_FIELD, type ContactMessage, type ContactResult } from './form';

/** A person cannot fill the form in faster than this. */
const MIN_FILL_MS = 3000;
const RATE_LIMIT = 3;
const RATE_WINDOW_MS = 10 * 60 * 1000;

/** Safe to log: a failed query's own message quotes the visitor's details, its cause does not. */
function reason(err: unknown): string {
  const cause = err instanceof Error && err.cause ? err.cause : err;
  return cause instanceof Error ? cause.message : String(cause);
}

/**
 * Sends the gallery its copy and says how the stored row should end up. The
 * row stays 'stored' when a missing setting means the copy was not attempted.
 */
async function emailGallery(
  message: ContactMessage,
): Promise<{ status: 'stored' | 'emailed' | 'email_failed'; error: string | null }> {
  const galleryEmail = process.env.GALLERY_EMAIL;
  if (!process.env.RESEND_API_KEY || !galleryEmail) {
    const missing = galleryEmail ? 'RESEND_API_KEY' : 'GALLERY_EMAIL';
    const error = `${missing} not set; gallery notification skipped`;
    console.warn(error);
    return { status: 'stored', error };
  }
  const sent = await sendGalleryCopy(message, galleryEmail);
  return sent.success
    ? { status: 'emailed', error: null }
    : { status: 'email_failed', error: sent.error };
}

export async function submitContactForm(form: FormData): Promise<ContactResult> {
  try {
    const read = readContactForm(form);
    // Both times come from the visitor's own clock, so a wrong clock does no harm.
    const fillMs = Number(form.get('sentAt')) - Number(form.get('startedAt'));
    if (!read || !form.get('startedAt') || Number.isNaN(fillMs)) return { status: 'failed' };
    if ('errors' in read) return { status: 'invalid', errors: read.errors };

    // Spam gets the same answer as a real message, so it learns nothing.
    if (form.get(TRAP_FIELD) || fillMs < MIN_FILL_MS) return { status: 'sent' };

    const { message } = read;
    const createdAt = new Date();
    const senderHash = createHash('sha256').update(message.email.toLowerCase()).digest('hex');
    const [recent] = await db
      .select({ messages: count() })
      .from(contactMessages)
      .where(
        and(
          eq(contactMessages.senderHash, senderHash),
          gte(contactMessages.createdAt, new Date(createdAt.getTime() - RATE_WINDOW_MS)),
        ),
      );
    if (recent.messages >= RATE_LIMIT) return { status: 'rate_limited' };

    const [{ id }] = await db
      .insert(contactMessages)
      .values({ ...message, createdAt, senderHash, status: 'stored' })
      .returning({ id: contactMessages.id });

    // The message is safe from here on: nothing below may tell the visitor it failed.
    try {
      const outcome = await emailGallery(message);
      if (outcome.status === 'email_failed') {
        console.error(JSON.stringify({ event: 'contact_email_failed', id, reason: outcome.error }));
      }
      await db.update(contactMessages).set(outcome).where(eq(contactMessages.id, id));
    } catch (err) {
      console.error(JSON.stringify({ event: 'contact_status_not_saved', id, reason: reason(err) }));
    }
    return { status: 'sent' };
  } catch (err) {
    console.error(JSON.stringify({ event: 'contact_store_failed', reason: reason(err) }));
    return { status: 'failed' };
  }
}
