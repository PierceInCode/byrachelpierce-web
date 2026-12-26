import { describe, expect, it } from 'vitest';
import * as shareImageFile from '@/app/opengraph-image';
import { canonicalPath, DEFAULT_SHARE_IMAGE, pageMetadata } from '@/lib/page-metadata';

describe('canonicalPath', () => {
  const collection = (sp: Parameters<typeof canonicalPath>[1]) =>
    canonicalPath('/collection', sp, { keep: { view: 'all' } });

  it('keeps the all-paintings view and the page, view first', () => {
    expect(collection({ tags: '7', page: '2', view: 'all' })).toBe('/collection?view=all&page=2');
    expect(collection({ view: 'all' })).toBe('/collection?view=all');
    expect(collection({ page: '2' })).toBe('/collection?page=2');
  });

  it('drops searches and filters, repeated ones too', () => {
    expect(collection({ tags: '7' })).toBe('/collection');
    expect(collection({ tags: ['7', '8'], q: 'turtle' })).toBe('/collection');
    expect(canonicalPath('/collection/sea-life', { page: '3', q: 'turtle', medium: 'Oil' })).toBe(
      '/collection/sea-life?page=3',
    );
  });

  it('drops a view it does not know, and any view where none is kept', () => {
    expect(collection({ view: 'grid' })).toBe('/collection');
    expect(canonicalPath('/collection/sea-life', { view: 'all' })).toBe('/collection/sea-life');
  });

  it.each(['abc', '1', '0', '-2', '', undefined])('drops page=%s', (page) => {
    expect(collection({ page })).toBe('/collection');
  });

  it('reads the page number as the pages do', () => {
    expect(collection({ page: ['3', '4'] })).toBe('/collection?page=3');
    expect(collection({ page: '02' })).toBe('/collection?page=2');
  });
});

describe('pageMetadata', () => {
  it('names the official address and repeats the site-wide share tags', () => {
    const md = pageMetadata({ title: 'Story', description: 'About her.', path: '/story' });

    expect(md.title).toBe('Story');
    expect(md.description).toBe('About her.');
    expect(md.alternates?.canonical).toBe('/story');
    expect(md.openGraph).toMatchObject({
      siteName: 'by Rachel Pierce',
      locale: 'en_US',
      type: 'website',
      url: '/story',
    });
    expect(md.twitter).toMatchObject({ card: 'summary_large_image' });
  });

  it('passes a picture through to both kinds of share tag', () => {
    const md = pageMetadata({ path: '/x', image: '/art/web/a.jpg', imageAlt: 'A turtle' });
    const images = [{ url: '/art/web/a.jpg', alt: 'A turtle' }];

    expect(md.openGraph?.images).toEqual(images);
    expect(md.twitter?.images).toEqual(images);
  });

  it('gives a page without a picture the site one', () => {
    const md = pageMetadata({ path: '/story' });

    expect(md.openGraph?.images).toEqual([DEFAULT_SHARE_IMAGE]);
    expect(md.twitter?.images).toEqual([DEFAULT_SHARE_IMAGE]);
  });

  it('leaves the home page picture to Next', () => {
    const md = pageMetadata({ path: '/' });

    expect(md.openGraph).not.toHaveProperty('images');
    expect(md.twitter).not.toHaveProperty('images');
  });

  it('describes the site picture as the file that draws it does', () => {
    expect(DEFAULT_SHARE_IMAGE).toEqual({
      url: '/opengraph-image',
      alt: shareImageFile.alt,
      type: shareImageFile.contentType,
      ...shareImageFile.size,
    });
  });
});
