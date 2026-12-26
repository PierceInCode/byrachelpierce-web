/** The measured inches of a painting; null = not measured. */
export interface PaintingSize {
  widthIn: number | null;
  heightIn: number | null;
  depthIn: number | null;
}

/**
 * A painting's exact size, width first, or null when it has not been measured.
 * The catalogue's size range (`physicalSize`) is never shown: visitors need to
 * know whether a painting fits their wall, and a range cannot tell them.
 */
export function formatPaintingSize({ widthIn, heightIn, depthIn }: PaintingSize): string | null {
  if (!widthIn || !heightIn) return null;
  return `${[widthIn, heightIn, ...(depthIn ? [depthIn] : [])].join(' × ')} in`;
}
