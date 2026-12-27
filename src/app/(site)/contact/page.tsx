/**
 * Contact page: the contact form beside where to find the gallery and Rachel.
 */

import type { Metadata } from 'next';
import Link from 'next/link';
import { ContactForm } from '@/components/contact/ContactForm';
import { GALLERY_ADDRESS, SOCIAL, SITE_NAME } from '@/lib/constants';
import { pageMetadata } from '@/lib/page-metadata';
import '@/components/contact/contact.css';

export const metadata: Metadata = pageMetadata({
  title: 'Contact',
  description:
    'Get in touch with Rachel Pierce — commission a custom painting, ask about gallery hours, or send a message to the studio on Sanibel Island, Florida.',
  path: '/contact',
});

const SOCIAL_ROWS = [
  { label: 'Instagram', url: SOCIAL.instagram, handle: '@by_rachelpierce' },
  { label: 'Facebook', url: SOCIAL.facebook, handle: 'byrachelpierce' },
  { label: 'YouTube', url: SOCIAL.youtube, handle: '@byrachelpierce' },
];

export default function ContactPage() {
  return (
    <div className="contact-page">
      <p className="contact-kicker">Get in Touch</p>
      <h1>Contact</h1>
      <p className="contact-intro">
        Questions about a piece, custom commission inquiries, press requests, or just want to say
        hello — we&apos;d love to hear from you.
      </p>

      <div className="contact-layout">
        <ContactForm variant="contact" page="/contact" />

        <div className="contact-details">
          <p>Reach Rachel directly through social media, or visit the gallery on Periwinkle Way.</p>
          <h2>Find Us</h2>

          <section>
            <h3>Gallery Location</h3>
            <p>{SITE_NAME}</p>
            <p>{GALLERY_ADDRESS}</p>
          </section>

          <section>
            <h3>Follow Rachel</h3>
            <ul>
              {SOCIAL_ROWS.map(({ label, url, handle }) => (
                <li key={label}>
                  <a className="contact-row" href={url} target="_blank" rel="noopener noreferrer">
                    <span>{label}</span>
                    <span>{handle} ↗</span>
                  </a>
                </li>
              ))}
            </ul>
          </section>

          <Link className="contact-commission" href="/custom">
            <span>Want a custom piece?</span>
            <strong>Commission an Original →</strong>
          </Link>
        </div>
      </div>
    </div>
  );
}
