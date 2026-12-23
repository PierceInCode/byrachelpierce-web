/**
 * The picture shown when a page is shared and has none of its own (painting
 * pages use the painting). Next adds the og:image tags by finding this file,
 * and repeats the image as twitter:image. There is no twitter-image file on
 * purpose: it would replace the painting on shared painting pages.
 *
 * No artwork here: the art files are not in git. Tailwind and the CSS tokens
 * do not reach this renderer, so colours come from constants.
 */

import { ImageResponse } from 'next/og';
import { GULF_HEX, PAPER_HEX } from '@/lib/constants';
import { NAME_OUTLINE, PLACE_OUTLINE } from '@/lib/wordmark-outlines';

export const alt = 'Rachel Pierce, Sanibel Island, Florida';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function OpenGraphImage() {
  return new ImageResponse(
    <div style={{ display: 'flex', width: '100%', height: '100%', background: GULF_HEX }}>
      <svg width="1200" height="630" viewBox="0 0 1200 630" fill={PAPER_HEX}>
        {/* The outlines are 884 and 385 wide; these offsets centre them. */}
        <path transform="translate(158 338)" d={NAME_OUTLINE} />
        <path transform="translate(407 424)" d={PLACE_OUTLINE} fillOpacity="0.8" />
      </svg>
    </div>,
    size,
  );
}
