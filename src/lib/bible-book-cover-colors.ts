const HUE_COUNT = 11;

// A broad rotation keeps neighboring books in different color families.
const HUE_STEP = 7;

// Six distinct tones per hue family give all 66 books unique cover colors.
const COVER_TONES = [
  { saturation: 38, lightness: 78 },
  { saturation: 68, lightness: 78 },
  { saturation: 98, lightness: 78 },
  { saturation: 38, lightness: 92 },
  { saturation: 68, lightness: 92 },
  { saturation: 98, lightness: 92 },
] as const;

const BIBLE_BOOK_COUNT = HUE_COUNT * COVER_TONES.length;

export function getBibleBookCoverColor(bookOrder: number): string {
  const index =
    ((Math.trunc(bookOrder) - 1) % BIBLE_BOOK_COUNT + BIBLE_BOOK_COUNT) % BIBLE_BOOK_COUNT;
  const hueIndex = (index * HUE_STEP) % HUE_COUNT;
  const hue = (hueIndex * 360) / HUE_COUNT;
  const tone = COVER_TONES[Math.floor(index / HUE_COUNT)];

  return `hsl(${hue.toFixed(1)} ${tone.saturation}% ${tone.lightness}%)`;
}
