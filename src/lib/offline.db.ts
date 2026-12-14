import type { Book, Chapter, CommentaryEntry, Verse } from "@/types";

const DB_NAME = "berrie-offline-v1";
const DB_VERSION = 1;

export interface OfflineTranslationMeta {
  id: number;
  abbreviation: string;
  title: string;
  license: string | null;
  verseCount: number;
  chapterCount: number;
  byteSize: number;
  downloadedAt: string;
}

export interface OfflineCommentaryMeta {
  id: number;
  name: string;
  author: string | null;
  entryCount: number;
  byteSize: number;
  downloadedAt: string;
}

export interface OfflineChapterVersesRow {
  key: string; // `${translation_id}:${chapter_id}`
  translation_id: number;
  chapter_id: number;
  verses: Verse[];
}

export interface OfflineChapterCommentaryRow {
  key: string; // `${commentary_id}:${chapter_id}`
  commentary_id: number;
  chapter_id: number;
  entries: CommentaryEntry[];
}

type StoreName =
  | "translations"
  | "books"
  | "chapters"
  | "verses"
  | "commentaries"
  | "commentary_entries";

let dbPromise: Promise<IDBDatabase | null> | null = null;

function openOfflineDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === "undefined") return Promise.resolve(null);
  if (dbPromise) return dbPromise;

  dbPromise = new Promise<IDBDatabase | null>((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);

      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains("translations")) {
          db.createObjectStore("translations", { keyPath: "id" });
        }
        if (!db.objectStoreNames.contains("books")) {
          db.createObjectStore("books", { keyPath: "id" });
        }
        if (!db.objectStoreNames.contains("chapters")) {
          const chStore = db.createObjectStore("chapters", { keyPath: "id" });
          chStore.createIndex("by_book", "book_id", { unique: false });
        }
        if (!db.objectStoreNames.contains("verses")) {
          const vStore = db.createObjectStore("verses", { keyPath: "key" });
          vStore.createIndex("by_translation", "translation_id", { unique: false });
        }
        if (!db.objectStoreNames.contains("commentaries")) {
          db.createObjectStore("commentaries", { keyPath: "id" });
        }
        if (!db.objectStoreNames.contains("commentary_entries")) {
          const ceStore = db.createObjectStore("commentary_entries", { keyPath: "key" });
          ceStore.createIndex("by_commentary", "commentary_id", { unique: false });
        }
      };

      req.onsuccess = () => resolve(req.result);
      req.onerror = () => {
        dbPromise = null;
        resolve(null);
      };
    } catch {
      dbPromise = null;
      resolve(null);
    }
  });

  return dbPromise;
}

function reqToPromise<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("IndexedDB request failed"));
  });
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error("IndexedDB transaction failed"));
    tx.onabort = () => reject(tx.error ?? new Error("IndexedDB transaction aborted"));
  });
}

async function getOne<T>(store: StoreName, key: IDBValidKey): Promise<T | null> {
  const db = await openOfflineDb();
  if (!db) return null;
  const tx = db.transaction(store, "readonly");
  const result = await reqToPromise<T | undefined>(tx.objectStore(store).get(key));
  return result ?? null;
}

async function getAll<T>(store: StoreName): Promise<T[]> {
  const db = await openOfflineDb();
  if (!db) return [];
  const tx = db.transaction(store, "readonly");
  return reqToPromise<T[]>(tx.objectStore(store).getAll());
}

async function getAllByIndex<T>(
  store: StoreName,
  indexName: string,
  value: IDBValidKey,
): Promise<T[]> {
  const db = await openOfflineDb();
  if (!db) return [];
  const tx = db.transaction(store, "readonly");
  const idx = tx.objectStore(store).index(indexName);
  return reqToPromise<T[]>(idx.getAll(value));
}

async function putMany<T>(store: StoreName, items: T[]): Promise<void> {
  if (items.length === 0) return;
  const db = await openOfflineDb();
  if (!db) throw new Error("Offline storage is unavailable in this environment");
  const tx = db.transaction(store, "readwrite");
  const objStore = tx.objectStore(store);
  for (const item of items) {
    objStore.put(item);
  }
  await txDone(tx);
}

async function putOne<T>(store: StoreName, item: T): Promise<void> {
  await putMany(store, [item]);
}

async function deleteOne(store: StoreName, key: IDBValidKey): Promise<void> {
  const db = await openOfflineDb();
  if (!db) return;
  const tx = db.transaction(store, "readwrite");
  tx.objectStore(store).delete(key);
  await txDone(tx);
}

async function deleteByIndex(
  store: StoreName,
  indexName: string,
  value: IDBValidKey,
): Promise<void> {
  const db = await openOfflineDb();
  if (!db) return;
  const tx = db.transaction(store, "readwrite");
  const idx = tx.objectStore(store).index(indexName);
  const keys = await reqToPromise<IDBValidKey[]>(idx.getAllKeys(value));
  const objStore = tx.objectStore(store);
  for (const key of keys) {
    objStore.delete(key);
  }
  await txDone(tx);
}

async function clearStore(store: StoreName): Promise<void> {
  const db = await openOfflineDb();
  if (!db) return;
  const tx = db.transaction(store, "readwrite");
  tx.objectStore(store).clear();
  await txDone(tx);
}

export const offlineDb = {
  // Books & Chapters
  getBooks: () => getAll<Book>("books"),
  saveBooks: (books: Book[]) => putMany("books", books),
  getChaptersByBook: (bookId: number) =>
    getAllByIndex<Chapter>("chapters", "by_book", bookId),
  getAllChapters: () => getAll<Chapter>("chapters"),
  saveChapters: (chapters: Chapter[]) => putMany("chapters", chapters),

  // Translations & Verses
  getTranslationsMeta: () => getAll<OfflineTranslationMeta>("translations"),
  getTranslationMeta: (id: number) => getOne<OfflineTranslationMeta>("translations", id),
  saveTranslationMeta: (meta: OfflineTranslationMeta) => putOne("translations", meta),
  deleteTranslationMeta: (id: number) => deleteOne("translations", id),

  getChapterVerses: async (
    chapterId: number,
    translationId: number,
  ): Promise<Verse[] | null> => {
    const row = await getOne<OfflineChapterVersesRow>(
      "verses",
      `${translationId}:${chapterId}`,
    );
    return row ? row.verses : null;
  },
  getChapterVersesByTranslation: (translationId: number) =>
    getAllByIndex<OfflineChapterVersesRow>("verses", "by_translation", translationId),
  saveChapterVersesBatch: (rows: OfflineChapterVersesRow[]) => putMany("verses", rows),
  deleteTranslationVerses: (translationId: number) =>
    deleteByIndex("verses", "by_translation", translationId),

  // Commentaries
  getCommentariesMeta: () => getAll<OfflineCommentaryMeta>("commentaries"),
  saveCommentaryMeta: (meta: OfflineCommentaryMeta) => putOne("commentaries", meta),
  deleteCommentaryMeta: (id: number) => deleteOne("commentaries", id),

  getChapterCommentaryEntries: async (
    chapterId: number,
    commentaryId: number,
  ): Promise<CommentaryEntry[] | null> => {
    const row = await getOne<OfflineChapterCommentaryRow>(
      "commentary_entries",
      `${commentaryId}:${chapterId}`,
    );
    return row ? row.entries : null;
  },
  saveChapterCommentaryBatch: (rows: OfflineChapterCommentaryRow[]) =>
    putMany("commentary_entries", rows),
  deleteCommentaryEntries: (commentaryId: number) =>
    deleteByIndex("commentary_entries", "by_commentary", commentaryId),

  // Full wipe of offline downloads (never touches user notes)
  clearAllDownloads: async (): Promise<void> => {
    await Promise.all([
      clearStore("translations"),
      clearStore("verses"),
      clearStore("commentaries"),
      clearStore("commentary_entries"),
    ]);
  },
};
