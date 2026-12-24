import Image from 'next/image';
import Link from 'next/link';
import type { Painting } from '@/types';
import { artUrl } from '@/lib/art-url';
import { getAvailabilityDisplay } from '@/lib/availability';
import './collection.css';

export function ArtworkCard({ painting }: { painting: Painting }) {
  const availability = getAvailabilityDisplay(painting.availability);

  return (
    <Link
      href={`/collection/painting/${painting.slug}`}
      className="art-card"
      data-testid="artwork-card"
    >
      <div className="art-frame">
        {painting.thumbPath ? (
          <Image
            src={artUrl(painting.thumbPath)}
            alt={painting.title}
            fill
            loading="lazy"
            sizes="(max-width: 640px) 45vw, (max-width: 1024px) 30vw, 220px"
          />
        ) : (
          <div className="art-blank" aria-hidden="true" />
        )}
      </div>
      <h3 className="art-title" data-testid="artwork-title">
        {painting.title}
      </h3>
      {painting.medium && <p className="art-line">{painting.medium}</p>}
      {availability && (
        <p className="art-line" data-availability={availability.variant}>
          {availability.label}
        </p>
      )}
    </Link>
  );
}
