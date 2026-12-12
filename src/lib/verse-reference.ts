import { fetchVersesByRef } from "@/lib/bible.service";
import type { Book, Translation } from "@/types";

export interface ParsedVerseReference {
  book: Book;
  chapter: number;
  verse: number;
  endVerse?: number;
  reference: string;
}

export interface ResolvedVersePayload {
  bookId: number;
  bookName: string;
  chapter: number;
  verse: number;
  endVerse?: number;
  reference: string;
  text: string;
  translation: string;
}

export type SelectedBibleVerse = ResolvedVersePayload;

const BOOK_ALIASES: Record<string, string> = {
  gen: "genesis",
  ge: "genesis",
  gn: "genesis",
  ex: "exodus",
  exo: "exodus",
  exod: "exodus",
  lev: "leviticus",
  lv: "leviticus",
  num: "numbers",
  nm: "numbers",
  deut: "deuteronomy",
  dt: "deuteronomy",
  josh: "joshua",
  judg: "judges",
  jdg: "judges",
  rth: "ruth",
  "1sam": "1 samuel",
  "2sam": "2 samuel",
  "1kgs": "1 kings",
  "2kgs": "2 kings",
  "1ki": "1 kings",
  "2ki": "2 kings",
  "1chr": "1 chronicles",
  "2chr": "2 chronicles",
  "1chron": "1 chronicles",
  "2chron": "2 chronicles",
  neh: "nehemiah",
  est: "esther",
  esth: "esther",
  ps: "psalms",
  psa: "psalms",
  psalm: "psalms",
  prov: "proverbs",
  pro: "proverbs",
  prv: "proverbs",
  eccl: "ecclesiastes",
  ecc: "ecclesiastes",
  sos: "song of solomon",
  song: "song of solomon",
  songs: "song of solomon",
  isa: "isaiah",
  jer: "jeremiah",
  lam: "lamentations",
  ezek: "ezekiel",
  eze: "ezekiel",
  dan: "daniel",
  hos: "hosea",
  obad: "obadiah",
  jon: "jonah",
  mic: "micah",
  nah: "nahum",
  hab: "habakkuk",
  zeph: "zephaniah",
  hag: "haggai",
  zech: "zechariah",
  mal: "malachi",
  mt: "matthew",
  mat: "matthew",
  matt: "matthew",
  mathew: "matthew",
  mk: "mark",
  mrk: "mark",
  lk: "luke",
  luk: "luke",
  jn: "john",
  jhn: "john",
  joh: "john",
  act: "acts",
  rom: "romans",
  rm: "romans",
  "1cor": "1 corinthians",
  "2cor": "2 corinthians",
  gal: "galatians",
  eph: "ephesians",
  phil: "philippians",
  php: "philippians",
  col: "colossians",
  "1thess": "1 thessalonians",
  "2thess": "2 thessalonians",
  "1thes": "1 thessalonians",
  "2thes": "2 thessalonians",
  "1tim": "1 timothy",
  "2tim": "2 timothy",
  tit: "titus",
  phlm: "philemon",
  phm: "philemon",
  heb: "hebrews",
  jas: "james",
  jam: "james",
  "1pet": "1 peter",
  "2pet": "2 peter",
  "1pt": "1 peter",
  "2pt": "2 peter",
  "1jn": "1 john",
  "2jn": "2 john",
  "3jn": "3 john",
  "1john": "1 john",
  "2john": "2 john",
  "3john": "3 john",
  rev: "revelation",
  revelations: "revelation",
};

function normalizeKey(raw: string): string {
  return raw.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;

  const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  const curr = new Array<number>(b.length + 1);

  for (let i = 1; i <= a.length; i++) {
    curr[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(
        prev[j] + 1,
        curr[j - 1] + 1,
        prev[j - 1] + cost,
      );
    }
    for (let j = 0; j <= b.length; j++) prev[j] = curr[j];
  }
  return prev[b.length];
}

/**
 * Resolves a user-typed book query (including abbreviations and common typos like "mathew")
 * against the loaded `books` list.
 */
export function matchBookByQuery(query: string, books: Book[]): Book | null {
  const norm = normalizeKey(query);
  if (!norm || books.length === 0) return null;

  const aliasTarget = BOOK_ALIASES[norm];
  const aliasNorm = aliasTarget ? normalizeKey(aliasTarget) : null;

  // 1. Exact name, abbreviation, or alias match
  for (const book of books) {
    const bName = normalizeKey(book.name);
    const bAbbr = normalizeKey(book.abbreviation ?? "");
    if (bName === norm || bAbbr === norm) return book;
    if (aliasNorm && (bName === aliasNorm || bAbbr === aliasNorm)) return book;
  }

  // 2. Prefix match (e.g. "mat" -> "Matthew", "1cor" -> "1 Corinthians")
  if (norm.length >= 2) {
    for (const book of books) {
      const bName = normalizeKey(book.name);
      const bAbbr = normalizeKey(book.abbreviation ?? "");
      if (bName.startsWith(norm) || bAbbr.startsWith(norm)) return book;
    }
  }

  // 3. Fuzzy edit-distance match for minor spelling typos (e.g. "mathew", "gensis", "phillipians")
  if (norm.length >= 4) {
    let best: Book | null = null;
    let bestDist = Infinity;
    const maxAllowed = norm.length >= 7 ? 2 : 1;

    for (const book of books) {
      const bName = normalizeKey(book.name);
      const dist = levenshtein(norm, bName);
      if (dist <= maxAllowed && dist < bestDist) {
        bestDist = dist;
        best = book;
      }
    }
    if (best) return best;
  }

  return null;
}

const AT_VERSE_REGEX =
  /^@\s*([1-3]?\s*[a-zA-Z][a-zA-Z\s.]*?)\s*[:.\s]+\s*(\d+)\s*[:.\s]\s*(\d+)(?:\s*[-–—]\s*(\d+))?\s*$/;

/**
 * Parses an inline `@reference` string such as:
 * - `@mathew:1:4`
 * - `@john 3:16`
 * - `@1cor:13:4-7`
 * - `@gen 1:1-3`
 */
export function parseAtVerseReference(
  input: string,
  books: Book[],
): ParsedVerseReference | null {
  const trimmed = input.trim();
  if (!trimmed.startsWith("@")) return null;

  const match = AT_VERSE_REGEX.exec(trimmed);
  if (!match) return null;

  const [, rawBook, rawChapter, rawVerse, rawEndVerse] = match;
  const book = matchBookByQuery(rawBook, books);
  if (!book) return null;

  const chapter = Number(rawChapter);
  const verse = Number(rawVerse);
  const parsedEnd = rawEndVerse ? Number(rawEndVerse) : undefined;
  const endVerse =
    parsedEnd !== undefined && parsedEnd > verse ? parsedEnd : undefined;

  if (!Number.isInteger(chapter) || chapter < 1) return null;
  if (!Number.isInteger(verse) || verse < 1) return null;

  const reference = endVerse
    ? `${book.name} ${chapter}:${verse}\u2013${endVerse}`
    : `${book.name} ${chapter}:${verse}`;

  return {
    book,
    chapter,
    verse,
    endVerse,
    reference,
  };
}

export async function resolveVerseByIds(
  bookId: number,
  bookName: string,
  chapter: number,
  verse: number,
  endVerse: number | undefined,
  translation: Translation,
): Promise<ResolvedVersePayload | null> {
  const verses = await fetchVersesByRef(bookId, chapter, translation.id);
  if (!verses.length) return null;

  const upper = endVerse && endVerse > verse ? endVerse : verse;
  const matched = verses.filter((v) => v.number >= verse && v.number <= upper);
  if (!matched.length) return null;

  const text =
    matched.length === 1
      ? matched[0].text
      : matched.map((v) => `${v.number} ${v.text}`).join(" ");

  const reference =
    matched.length > 1
      ? `${bookName} ${chapter}:${matched[0].number}\u2013${matched[matched.length - 1].number}`
      : `${bookName} ${chapter}:${matched[0].number}`;

  return {
    bookId,
    bookName,
    chapter,
    verse: matched[0].number,
    endVerse:
      matched.length > 1 ? matched[matched.length - 1].number : undefined,
    reference,
    text,
    translation: translation.abbreviation,
  };
}

export async function resolveAtVerseReference(
  parsed: ParsedVerseReference,
  translation: Translation,
): Promise<ResolvedVersePayload | null> {
  return resolveVerseByIds(
    parsed.book.id,
    parsed.book.name,
    parsed.chapter,
    parsed.verse,
    parsed.endVerse,
    translation,
  );
}
