import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';
import type { PaintingWithTags } from '@/types';
import { db } from '@/db';
import { paintings } from '@/db/schema';
import { getPaintingBySlug, getRelatedPaintings } from '@/lib/art-service';
import { artUrl } from '@/lib/art-url';
import { getAvailabilityDisplay } from '@/lib/availability';
import { getBreadcrumbCategory } from '@/lib/category-rules';
import { getAvailableAsText, groupSubjectTags } from '@/lib/painting-tags';
import { formatPaintingSize } from '@/lib/size';
import { paintingJsonLd, serializeJsonLd } from '@/lib/structured-data';
import { ArtworkGrid } from '@/components/collection/ArtworkGrid';
import '@/components/collection/collection.css';
import '@/components/collection/painting.css';

// ── Static params for SSG ─────────────────────────────────────────

export async function generateStaticParams() {
  const rows = await db.select({ slug: paintings.slug }).from(paintings);
  return rows.map((r) => ({ slug: r.slug }));
}

// An address outside that list gets the 404 page as whole HTML. Calling
// notFound() while rendering sends an empty page that only JavaScript fills in.
export const dynamicParams = false;

// ── Dynamic metadata ──────────────────────────────────────────────

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const painting = await getPaintingBySlug(slug);
  // Returning a title here would compete with the 404 page's own metadata.
  if (!painting) notFound();

  const facts = [painting.medium, formatPaintingSize(painting), painting.yearCreated]
    .filter(Boolean)
    .join(', ');
  const availability = getAvailabilityDisplay(painting.availability);

  return {
    title: painting.title,
    description: [
      `"${painting.title}"${facts && ` — ${facts}`}.`,
      'By Rachel Pierce.',
      ...(availability ? [`${availability.label}.`] : []),
    ].join(' '),
    openGraph: painting.webImagePath ? { images: [artUrl(painting.webImagePath)] } : undefined,
  };
}

// ── Page ──────────────────────────────────────────────────────────

// The image column in painting.css: the page's width, then about 58% of it.
const IMAGE_SIZES = '(min-width: 1500px) 840px, (min-width: 1024px) 58vw, 100vw';

function PaintingImage({ painting }: { painting: PaintingWithTags }) {
  if (!painting.webImagePath) return <div className="painting-frame painting-blank" aria-hidden />;

  const src = artUrl(painting.webImagePath);
  if (painting.widthPx && painting.heightPx) {
    return (
      <Image
        src={src}
        alt={painting.title}
        width={painting.widthPx}
        height={painting.heightPx}
        sizes={IMAGE_SIZES}
        className="painting-image"
        priority
      />
    );
  }
  // Without pixel dimensions, fit the painting in a fixed frame rather than
  // pass next/image a guessed shape.
  return (
    <div className="painting-frame">
      <Image src={src} alt={painting.title} fill sizes={IMAGE_SIZES} priority />
    </div>
  );
}

export default async function PaintingDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const painting = await getPaintingBySlug(slug);

  if (!painting) notFound();

  const related = await getRelatedPaintings(painting.id, 6);
  const category = getBreadcrumbCategory(painting);
  const availability = getAvailabilityDisplay(painting.availability);
  const availableAs = getAvailableAsText(painting.tags);
  const cta = availability?.cta;

  const facts = [
    { name: 'Medium', value: painting.medium },
    { name: 'Size', value: formatPaintingSize(painting) },
    { name: 'Year', value: painting.yearCreated },
    { name: 'Series', value: painting.series },
  ].filter((fact) => fact.value);

  return (
    <div className="collection painting">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(paintingJsonLd(painting, category)) }}
      />

      <nav aria-label="Breadcrumb" className="collection-breadcrumb">
        <ol>
          <li>
            <Link href="/collection">Collection</Link>
          </li>
          <li aria-hidden="true">/</li>
          {category && (
            <>
              <li>
                <Link href={`/collection/${category.slug}`}>{category.label}</Link>
              </li>
              <li aria-hidden="true">/</li>
            </>
          )}
          <li aria-current="page">{painting.title}</li>
        </ol>
      </nav>

      <div className="painting-layout">
        <div className="painting-picture">
          <PaintingImage painting={painting} />
        </div>

        <div className="painting-details">
          <h1>{painting.title}</h1>

          {(facts.length > 0 || availability) && (
            <dl className="painting-facts">
              {facts.map(({ name, value }) => (
                <div key={name}>
                  <dt>{name}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
              {availability && (
                <div>
                  <dt>Availability</dt>
                  <dd data-availability={availability.variant}>{availability.label}</dd>
                </div>
              )}
            </dl>
          )}

          {cta &&
            (cta.href.startsWith('http') ? (
              <a
                href={cta.href}
                target="_blank"
                rel="noopener noreferrer"
                className="painting-action"
              >
                {cta.label}
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            ) : (
              <Link href={cta.href} className="painting-action">
                {cta.label}
              </Link>
            ))}

          {availableAs && <p className="painting-products">{availableAs}.</p>}
          {painting.notes && <p className="painting-notes">{painting.notes}</p>}

          {groupSubjectTags(painting.tags).map((group) => (
            <section key={group.name} className="painting-tags">
              <h2>{group.name}</h2>
              <ul>
                {group.tags.map((tag) => (
                  <li key={tag.tagId}>
                    <Link href={`/collection?tags=${tag.tagId}`}>{tag.tagName}</Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </div>

      {related.length > 0 && (
        <section className="collection-more" aria-labelledby="related-heading">
          <h2 id="related-heading">More like this</h2>
          <div className="painting-related">
            <ArtworkGrid paintings={related} />
          </div>
        </section>
      )}
    </div>
  );
}
