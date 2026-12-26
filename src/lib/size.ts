/** The physical-size columns of a painting. */
export interface PaintingSize {
  widthIn: number | null;
  heightIn: number | null;
  depthIn: number | null;
  physicalSize: string | null;
}

/** "Medium (16-30in)" → "Medium (16–30 in)"; a phrase in no known shape stays as stored. */
function tidySizeRange(stored: string): string {
  return stored
    .replace(/\((\d+)-(\d+)in\)$/, '($1–$2 in)')
    .replace(/\((\d+)in\+\)$/, '($1 in and up)')
    .replace(/\(under (\d+)in\)$/, '(under $1 in)');
}

/**
 * A painting's size for display: the measured inches, width first, or else the
 * catalogue's size range, or null when neither is known. Some rows carry inches
 * and a range that disagree; the inches win and the range is not shown.
 */
export function formatPaintingSize(size: PaintingSize): string | null {
  const { widthIn, heightIn, depthIn, physicalSize } = size;
  if (widthIn && heightIn) {
    return `${[widthIn, heightIn, ...(depthIn ? [depthIn] : [])].join(' × ')} in`;
  }
  return physicalSize ? tidySizeRange(physicalSize.trim()) || null : null;
}
