import Link from 'next/link';
import './collection.css';

interface EmptyStateProps {
  heading: string;
  body: string;
  actionLabel: string;
  actionHref: string;
}

export function EmptyState({ heading, body, actionLabel, actionHref }: EmptyStateProps) {
  return (
    <div className="collection-empty">
      <p className="collection-empty-heading">{heading}</p>
      <p className="collection-empty-body">{body}</p>
      <Link href={actionHref} className="collection-link">
        {actionLabel}
      </Link>
    </div>
  );
}
