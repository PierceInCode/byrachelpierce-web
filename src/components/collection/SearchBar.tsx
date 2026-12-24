'use client';

import { useRouter, useSearchParams, usePathname } from 'next/navigation';
import { useRef, useCallback, useEffect, useId, useState } from 'react';
import './collection.css';

/**
 * Searches as the visitor types. It is also a plain GET form, so Enter works at
 * once, and so does the whole box when JavaScript has not loaded: the hidden
 * fields carry the other filters along.
 */
export function SearchBar() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [value, setValue] = useState(searchParams.get('q') ?? '');
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inputId = useId();

  useEffect(() => {
    setValue(searchParams.get('q') ?? '');
  }, [searchParams]);

  // A search still waiting must not pull a visitor back from the next page.
  useEffect(() => () => cancelPending(), []);

  function cancelPending() {
    if (timerRef.current) clearTimeout(timerRef.current);
  }

  const updateSearch = useCallback(
    (query: string) => {
      const params = new URLSearchParams(searchParams.toString());
      if (query) {
        params.set('q', query);
      } else {
        params.delete('q');
      }
      params.delete('page');
      router.push(`${pathname}?${params.toString()}`);
    },
    [router, pathname, searchParams],
  );

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const val = e.target.value;
    setValue(val);
    cancelPending();
    timerRef.current = setTimeout(() => updateSearch(val), 350);
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    cancelPending();
    updateSearch(value);
  }

  const otherParams = [...searchParams.entries()].filter(([key]) => key !== 'q' && key !== 'page');

  return (
    <form
      role="search"
      action={pathname}
      method="get"
      className="collection-search"
      onSubmit={handleSubmit}
    >
      <label htmlFor={inputId} className="sr-only">
        Search paintings
      </label>
      <input
        id={inputId}
        type="search"
        name="q"
        placeholder="Search paintings..."
        value={value}
        onChange={handleChange}
      />
      {otherParams.map(([key, param], i) => (
        <input key={`${key}-${i}`} type="hidden" name={key} value={param} />
      ))}
      <button type="submit" aria-label="Search">
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" aria-hidden="true">
          <circle cx="8.5" cy="8.5" r="5.75" strokeWidth="1.5" />
          <path d="m13 13 4.5 4.5" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      </button>
    </form>
  );
}
