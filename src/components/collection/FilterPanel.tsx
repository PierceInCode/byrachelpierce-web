'use client';

import { useRouter, useSearchParams, usePathname } from 'next/navigation';
import { useId, useState } from 'react';
import './collection.css';

interface FilterPanelProps {
  mediums: string[];
  tagsByCategory: Record<string, { id: number; name: string }[]>;
}

export function FilterPanel({ mediums, tagsByCategory }: FilterPanelProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [open, setOpen] = useState(false);
  const panelId = useId();

  const currentMedium = searchParams.get('medium') ?? '';
  const currentTags = searchParams.get('tags')?.split(',').filter(Boolean) ?? [];

  function updateParams(key: string, value: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (value) {
      params.set(key, value);
    } else {
      params.delete(key);
    }
    params.delete('page');
    router.push(`${pathname}?${params.toString()}`);
  }

  function toggleTag(tagId: string) {
    const next = currentTags.includes(tagId)
      ? currentTags.filter((t) => t !== tagId)
      : [...currentTags, tagId];
    updateParams('tags', next.join(','));
  }

  function toggleMedium(medium: string) {
    updateParams('medium', currentMedium === medium ? '' : medium);
  }

  const tagGroups = Object.entries(tagsByCategory);
  if (mediums.length === 0 && tagGroups.length === 0) return null;

  return (
    <div className="filters">
      {/* Below 1024px the panel is folded behind this button (collection.css). */}
      <button
        type="button"
        className="filter-toggle"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen(!open)}
      >
        Filters
      </button>

      <aside
        id={panelId}
        className="filter-sidebar"
        aria-label="Filters"
        data-open={open || undefined}
      >
        {mediums.length > 0 && (
          <fieldset className="filter-group">
            <legend className="filter-name">Medium</legend>
            {mediums.map((medium) => (
              <label key={medium} className="filter-option">
                <input
                  type="checkbox"
                  checked={currentMedium === medium}
                  onChange={() => toggleMedium(medium)}
                />
                {medium}
              </label>
            ))}
          </fieldset>
        )}

        {tagGroups.map(([category, categoryTags]) => (
          <details key={category} className="filter-group">
            <summary className="filter-name">{category}</summary>
            {categoryTags.map((tag) => (
              <label key={tag.id} className="filter-option">
                <input
                  type="checkbox"
                  checked={currentTags.includes(String(tag.id))}
                  onChange={() => toggleTag(String(tag.id))}
                />
                {tag.name}
              </label>
            ))}
          </details>
        ))}
      </aside>
    </div>
  );
}
