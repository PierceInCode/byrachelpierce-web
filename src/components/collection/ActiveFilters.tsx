'use client';

import { useRouter, useSearchParams, usePathname } from 'next/navigation';
import './collection.css';

interface ActiveFiltersProps {
  mediums: string[];
  tagsByCategory: Record<string, { id: number; name: string }[]>;
  /** Where to go once no filter is left; the page's own address unless given */
  clearedHref?: string;
}

export function ActiveFilters({ tagsByCategory, clearedHref }: ActiveFiltersProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const currentMedium = searchParams.get('medium') ?? '';
  const currentQuery = searchParams.get('q') ?? '';
  const currentTags = searchParams.get('tags')?.split(',').filter(Boolean) ?? [];

  const hasFilters = currentMedium || currentQuery || currentTags.length > 0;
  if (!hasFilters) return null;

  // Resolve tag IDs to names. A link can carry a tag the filters never offer.
  const allTags = Object.values(tagsByCategory).flat();
  const activeTagNames = currentTags.map((id) => {
    const tag = allTags.find((t) => String(t.id) === id);
    return tag ? tag.name : 'Other filter';
  });

  function removeParam(key: string, value?: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (key === 'tags' && value) {
      const remaining = currentTags.filter((t) => t !== value);
      if (remaining.length > 0) {
        params.set('tags', remaining.join(','));
      } else {
        params.delete('tags');
      }
    } else {
      params.delete(key);
    }
    params.delete('page');
    if (params.size === 0) clearAll();
    else router.push(`${pathname}?${params.toString()}`);
  }

  function clearAll() {
    router.push(clearedHref ?? pathname);
  }

  const pills = [
    ...(currentQuery
      ? [{ key: 'q', label: `“${currentQuery}”`, remove: () => removeParam('q') }]
      : []),
    ...(currentMedium
      ? [{ key: 'medium', label: currentMedium, remove: () => removeParam('medium') }]
      : []),
    ...currentTags.map((tagId, i) => ({
      key: `tag-${tagId}`,
      label: activeTagNames[i],
      remove: () => removeParam('tags', tagId),
    })),
  ];

  return (
    <div className="active-filters" role="group" aria-label="Active filters">
      {pills.map(({ key, label, remove }) => (
        <button key={key} type="button" className="active-filter" onClick={remove}>
          <span className="sr-only">Remove filter: </span>
          {label}
          <span aria-hidden="true">&times;</span>
        </button>
      ))}
      <button type="button" className="collection-link" onClick={clearAll}>
        Clear all
      </button>
    </div>
  );
}
