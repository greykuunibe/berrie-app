const HUE_COUNT = 11;

// A broad rotation keeps neighboring books in different color families.
const HUE_STEP = 7;

// Keep saturation consistent; use spaced lightness tiers to distinguish books
// that share a hue family.
const COVER_SATURATION = 72;
const COVER_LIGHTNESS = [72, 76, 80, 84, 88, 92] as const;

const BIBLE_BOOK_COUNT = HUE_COUNT * COVER_LIGHTNESS.length;

export function getBibleBookCoverColor(bookOrder: number): string {
  const index =
    ((Math.trunc(bookOrder) - 1) % BIBLE_BOOK_COUNT + BIBLE_BOOK_COUNT) % BIBLE_BOOK_COUNT;
  const hueIndex = (index * HUE_STEP) % HUE_COUNT;
  const hue = (hueIndex * 360) / HUE_COUNT;
  const lightness = COVER_LIGHTNESS[Math.floor(index / HUE_COUNT)];

  return `hsl(${hue.toFixed(1)} ${COVER_SATURATION}% ${lightness}%)`;
}
