/**
 * Commissions page: how ordering a custom painting works, and the form that
 * starts it.
 */

import type { Metadata } from 'next';
import { ContactForm } from '@/components/contact/ContactForm';
import { pageMetadata } from '@/lib/page-metadata';
import '@/components/contact/contact.css';

export const metadata: Metadata = pageMetadata({
  title: 'Custom Orders',
  description:
    'Commission a custom original painting by Rachel Pierce. Original coastal art made to your specifications — perfect for gifts, home décor, and special occasions.',
  path: '/custom',
});

const STEPS = [
  {
    number: '01',
    title: 'Reach Out',
    description:
      'Tell Rachel about your vision — subject, size, color palette, and any special details. The more you share, the better.',
  },
  {
    number: '02',
    title: 'Consultation',
    description:
      'Rachel will discuss the commission, confirm the scope, and provide a quote based on size and complexity.',
  },
  {
    number: '03',
    title: 'Creation',
    description:
      'Rachel brings your vision to life in her signature vibrant style. You may receive progress updates along the way.',
  },
  {
    number: '04',
    title: 'Delivery',
    description:
      'Your original painting is carefully packaged and shipped — or available for pickup at the Sanibel gallery.',
  },
];

export default function CustomPage() {
  return (
    <div className="contact-page">
      <p className="contact-kicker">Commission an Original</p>
      <h1>Custom Orders</h1>
      <p className="contact-intro">
        Have a specific subject, size, or occasion in mind? Rachel accepts commissions for custom
        original paintings — a meaningful, lasting piece created just for you.
      </p>

      <div className="contact-layout">
        <section aria-labelledby="process-heading">
          <p className="contact-kicker">How It Works</p>
          <h2 id="process-heading">The Commission Process</h2>
          <ol className="commission-steps">
            {STEPS.map(({ number, title, description }) => (
              <li key={number}>
                <span className="commission-number">{number}</span>
                <div>
                  <h3>{title}</h3>
                  <p>{description}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="form-heading">
          <h2 id="form-heading">Ready to Commission a Piece?</h2>
          <ContactForm variant="commission" page="/custom" />
        </section>
      </div>
    </div>
  );
}
