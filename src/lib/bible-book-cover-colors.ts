const BIBLE_BOOK_COUNT = 66;

export function getBibleBookCoverColor(bookOrder: number): string {
  const index = ((bookOrder - 1) % BIBLE_BOOK_COUNT + BIBLE_BOOK_COUNT) % BIBLE_BOOK_COUNT;
  const hue = (index * 137.508) % 360;
  return `hsl(${hue.toFixed(1)} 46% 88%)`;
}
