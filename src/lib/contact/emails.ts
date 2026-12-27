/**
 * The email a contact or commission message sets off: the gallery's copy. The
 * sender gets none, or a script could use the form to mail strangers.
 */

import { Resend } from 'resend';
import { SITE_NAME } from '@/lib/constants';
import type { ContactMessage } from './form';

const FROM = `${SITE_NAME} <${process.env.EMAIL_FROM || 'onboarding@resend.dev'}>`;

/** Every field the visitor filled in; a reply goes to them. */
export async function sendGalleryCopy(
  message: ContactMessage,
  galleryEmail: string,
): Promise<{ success: true } | { success: false; error: string }> {
  const fields = [
    ['Name', message.name],
    ['Email', message.email],
    ['Idea or subject', message.subject],
    ['Size wanted', message.sizeWanted],
    ['Needed by', message.neededBy],
    ['Rough budget', message.budget],
    ['Sent from page', message.page],
  ].filter(([, value]) => value);

  try {
    // Built per send, not at import: the constructor throws without a key,
    // and CI and the build import this file with none set.
    const resend = new Resend(process.env.RESEND_API_KEY);
    const { error } = await resend.emails.send({
      from: FROM,
      to: [galleryEmail],
      replyTo: message.email,
      subject: `${message.kind === 'commission' ? 'New commission inquiry' : 'New message'} from ${message.name}`,
      text: `${fields.map(([label, value]) => `${label}: ${value}`).join('\n')}\n\n${message.message}`,
    });
    return error ? { success: false, error: error.message } : { success: true };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : String(err) };
  }
}
