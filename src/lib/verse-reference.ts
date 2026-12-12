import { fetchVersesByRef } from "@/lib/bible.service";
import type { Book, Translation, Verse } from "@/types";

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

// ── Inline `@verse` autocomplete suggestions ──────────────────────────────────

export interface AtVerseSuggestion {
  stage: "empty" | "book" | "chapter" | "verse" | "range" | "complete";
  /** Muted non-selectable ghost text displayed inline right after the user's typed input */
  ghostSuffix: string;
  /** Whether to add a small visual gap before `ghostSuffix` (for hints, alias corrections, previews) */
  spaced?: boolean;
  /** Full replacement text when user accepts the suggestion with Tab or ArrowRight */
  acceptedText?: string;
  book?: Book;
  chapter?: number;
  verse?: number;
  endVerse?: number;
  /** Number of candidate books when in `book` stage (enables ArrowUp/ArrowDown cycling) */
  candidateCount?: number;
  /** Present when the user's input is already a complete valid verse reference */
  parsed?: ParsedVerseReference;
}

/**
 * Returns ranked book candidates for a partial or misspelled book query
 * (e.g. "m", "mat", "1 ", "1co", "jn", "mathew").
 */
export function findMatchingBooks(query: string, books: Book[]): Book[] {
  const trimmed = query.trim();
  const norm = normalizeKey(trimmed);
  if (!norm || books.length === 0) return [];

  const lowerTrimmed = trimmed.toLowerCase();
  const aliasTarget = BOOK_ALIASES[norm];
  const aliasNorm = aliasTarget ? normalizeKey(aliasTarget) : null;

  const seen = new Set<number>();
  const results: Book[] = [];
  const push = (book: Book) => {
    if (!seen.has(book.id)) {
      seen.add(book.id);
      results.push(book);
    }
  };

  // 1. Exact name, abbreviation, or alias match
  for (const book of books) {
    const bName = normalizeKey(book.name);
    const bAbbr = normalizeKey(book.abbreviation ?? "");
    if (bName === norm || bAbbr === norm) push(book);
    else if (aliasNorm && (bName === aliasNorm || bAbbr === aliasNorm)) push(book);
  }

  // 2. Direct case-insensitive prefix on canonical book name (preserves spaces like "1 ")
  const rawLower = query.toLowerCase();
  for (const book of books) {
    const nameLower = book.name.toLowerCase();
    if (nameLower.startsWith(rawLower) || nameLower.startsWith(lowerTrimmed)) {
      push(book);
    }
  }

  // 3. Normalized prefix on book name or abbreviation (e.g. "1co" -> "1 Corinthians")
  if (norm.length >= 2) {
    for (const book of books) {
      const bName = normalizeKey(book.name);
      const bAbbr = normalizeKey(book.abbreviation ?? "");
      if (bName.startsWith(norm) || bAbbr.startsWith(norm)) {
        push(book);
      }
    }
  }

  // 4. Fuzzy match for minor typos (e.g. "mathew", "gensis")
  if (results.length === 0 && norm.length >= 4) {
    const maxAllowed = norm.length >= 7 ? 2 : 1;
    const scored: Array<{ book: Book; dist: number }> = [];
    for (const book of books) {
      const dist = levenshtein(norm, normalizeKey(book.name));
      if (dist <= maxAllowed) scored.push({ book, dist });
    }
    scored.sort((a, b) => a.dist - b.dist);
    for (const item of scored) push(item.book);
  }

  return results;
}

const AT_RANGE_OPEN_REGEX =
  /^@\s*([1-3]?\s*[a-zA-Z][a-zA-Z\s.]*?)\s*[:.\s]+\s*(\d+)\s*[:.\s]\s*(\d+)\s*[-–—]$/;
const AT_VERSE_OPEN_REGEX =
  /^@\s*([1-3]?\s*[a-zA-Z][a-zA-Z\s.]*?)\s*[:.\s]+\s*(\d+)\s*[:.\s]$/;
const AT_CHAPTER_TYPED_REGEX =
  /^@\s*([1-3]?\s*[a-zA-Z][a-zA-Z\s.]*?)\s*[:.\s]+\s*(\d+)$/;
const AT_BOOK_SEP_REGEX =
  /^@\s*([1-3]?\s*[a-zA-Z][a-zA-Z\s.]*?)(\s+|:)$/;
const AT_BOOK_PARTIAL_REGEX = /^@([1-3]?\s*[a-zA-Z\s.]*)$/;

/**
 * Computes an inline ghost completion suggestion as the user types `@...`.
 */
export function getAtVerseSuggestion(
  input: string,
  books: Book[],
  options?: { candidateIndex?: number; verseCount?: number },
): AtVerseSuggestion | null {
  if (!input.startsWith("@") || input.includes("\n")) return null;

  if (input === "@") {
    return {
      stage: "empty",
      ghostSuffix: "Type a verse like @matthew:1:4 or @john 3:16 and press Enter",
      spaced: true,
    };
  }

  if (books.length === 0) return null;

  const verseCount = options?.verseCount;

  // 1. Complete reference (e.g. "@John 3:16", "@mathew:1:4", "@1cor 13:4-7")
  const parsed = parseAtVerseReference(input, books);
  if (parsed && !/[-–—:.\s]$/.test(input)) {
    if (parsed.chapter > parsed.book.chapter_count) {
      return {
        stage: "complete",
        ghostSuffix: `(ch 1\u2013${parsed.book.chapter_count})`,
        spaced: true,
        book: parsed.book,
        chapter: parsed.chapter,
      };
    }
    if (
      verseCount !== undefined &&
      verseCount > 0 &&
      (parsed.verse > verseCount ||
        (parsed.endVerse !== undefined && parsed.endVerse > verseCount))
    ) {
      return {
        stage: "complete",
        ghostSuffix: `(v 1\u2013${verseCount})`,
        spaced: true,
        book: parsed.book,
        chapter: parsed.chapter,
        verse: parsed.verse,
      };
    }
    return {
      stage: "complete",
      ghostSuffix: "",
      spaced: true,
      book: parsed.book,
      chapter: parsed.chapter,
      verse: parsed.verse,
      endVerse: parsed.endVerse,
      parsed,
    };
  }

  // 2. Starting a verse range (e.g. "@John 3:16-")
  const rangeMatch = AT_RANGE_OPEN_REGEX.exec(input);
  if (rangeMatch) {
    const [, rawBook, rawChapter, rawVerse] = rangeMatch;
    const book = matchBookByQuery(rawBook, books);
    if (!book) return null;
    const chapter = Number(rawChapter);
    const verse = Number(rawVerse);
    if (chapter < 1 || chapter > book.chapter_count || verse < 1) return null;
    const nextEnd = verse + 1;
    if (verseCount !== undefined && verseCount > 0 && nextEnd > verseCount) {
      return {
        stage: "range",
        ghostSuffix: `(v 1\u2013${verseCount})`,
        spaced: true,
        book,
        chapter,
        verse,
      };
    }
    return {
      stage: "range",
      ghostSuffix: String(nextEnd),
      acceptedText: `${input}${nextEnd}`,
      book,
      chapter,
      verse,
    };
  }

  // 3. Book + chapter + separator waiting for verse (e.g. "@John 3:" or "@matthew:1:")
  const verseOpenMatch = AT_VERSE_OPEN_REGEX.exec(input);
  if (verseOpenMatch) {
    const [, rawBook, rawChapter] = verseOpenMatch;
    const book = matchBookByQuery(rawBook, books);
    if (!book) return null;
    const chapter = Number(rawChapter);
    if (chapter < 1 || chapter > book.chapter_count) {
      return {
        stage: "verse",
        ghostSuffix: `(ch 1\u2013${book.chapter_count})`,
        spaced: true,
        book,
        chapter,
      };
    }
    return {
      stage: "verse",
      ghostSuffix: "1",
      acceptedText: `${input}1`,
      book,
      chapter,
    };
  }

  // 4. Book + chapter typed, waiting for `:verse` (e.g. "@John 3" or "@matthew:1")
  const chapterMatch = AT_CHAPTER_TYPED_REGEX.exec(input);
  if (chapterMatch) {
    const [, rawBook, rawChapter] = chapterMatch;
    const book = matchBookByQuery(rawBook, books);
    if (!book) return null;
    const chapter = Number(rawChapter);
    if (chapter < 1 || chapter > book.chapter_count) {
      return {
        stage: "chapter",
        ghostSuffix: `(ch 1\u2013${book.chapter_count})`,
        spaced: true,
        book,
        chapter,
      };
    }
    return {
      stage: "chapter",
      ghostSuffix: ":1",
      acceptedText: `${input}:1`,
      book,
      chapter,
    };
  }

  // 5. Book + space/colon waiting for chapter:verse (e.g. "@John " or "@matthew:")
  // Skip if the string including the trailing space is a strict prefix of a multi-word book (e.g. "@Song of ")
  const bookSepMatch = AT_BOOK_SEP_REGEX.exec(input);
  if (bookSepMatch) {
    const [, rawBook, sep] = bookSepMatch;
    const afterAt = input.slice(1).toLowerCase();
    const isMultiWordPrefix =
      sep !== ":" &&
      books.some(
        (b) =>
          b.name.toLowerCase().startsWith(afterAt) &&
          b.name.toLowerCase() !== rawBook.trim().toLowerCase(),
      );
    const normRaw = normalizeKey(rawBook);
    const exactOrAlias =
      !isMultiWordPrefix &&
      (Boolean(BOOK_ALIASES[normRaw]) ||
        books.some(
          (b) =>
            normalizeKey(b.name) === normRaw ||
            normalizeKey(b.abbreviation ?? "") === normRaw,
        ));
    const book = matchBookByQuery(rawBook, books);
    if (book && (sep === ":" || exactOrAlias)) {
      return {
        stage: "chapter",
        ghostSuffix: "1:1",
        acceptedText: `${input}1:1`,
        book,
      };
    }
  }

  // 6. Partial book name (e.g. "@m", "@mat", "@1", "@1 ", "@1co", "@jn", "@mathew", "@Song of ")
  const partialMatch = AT_BOOK_PARTIAL_REGEX.exec(input);
  if (partialMatch) {
    const rawQuery = partialMatch[1];
    if (!rawQuery.trim()) return null;

    const candidates = findMatchingBooks(rawQuery, books);
    if (candidates.length === 0) return null;

    const idx =
      ((options?.candidateIndex ?? 0) % candidates.length + candidates.length) %
      candidates.length;
    const book = candidates[idx];

    const nameLower = book.name.toLowerCase();
    const queryLower = rawQuery.toLowerCase();

    if (nameLower.startsWith(queryLower)) {
      const remainder = book.name.slice(rawQuery.length);
      if (remainder.length > 0) {
        return {
          stage: "book",
          ghostSuffix: remainder,
          acceptedText: `@${book.name} `,
          book,
          candidateCount: candidates.length,
        };
      }
      // User already typed the full exact book name (e.g. "@john")
      return {
        stage: "book",
        ghostSuffix: " 1:1",
        acceptedText: `${input} 1:1`,
        book,
        candidateCount: candidates.length,
      };
    }

    // Alias / shorthand / typo correction (e.g. "@jn" -> "John", "@1cor" -> "1 Corinthians", "@mathew" -> "Matthew")
    return {
      stage: "book",
      ghostSuffix: `\u2192 ${book.name}`,
      spaced: true,
      acceptedText: `@${book.name} `,
      book,
      candidateCount: candidates.length,
    };
  }

  return null;
}

/**
 * Formats a concise single-line muted verse preview from already-loaded chapter verses.
 */
export function formatVersePreview(
  verses: Verse[],
  verse: number,
  endVerse?: number,
): string | null {
  if (!verses.length) return null;
  const upper = endVerse && endVerse > verse ? endVerse : verse;
  const matched = verses.filter((v) => v.number >= verse && v.number <= upper);
  if (!matched.length) return null;

  const combined = matched
    .map((v) => v.text.replace(/\s+/g, " ").trim())
    .join(" ");
  if (!combined) return null;

  return `\u2014 "${combined}"`;
}
