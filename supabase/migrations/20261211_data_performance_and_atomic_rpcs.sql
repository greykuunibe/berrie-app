-- Migration: Data performance indexes & atomic RPCs
-- Recommended companion migration for berrie-app frontend services.
-- All frontend callers gracefully fall back when RPCs are not yet deployed.

-- ── 1. Composite Lookup Indexes ───────────────────────────────────────────────

CREATE INDEX IF NOT EXISTS idx_verses_translation_chapter_num
  ON public.verses (translation_id, chapter_id, number);

CREATE INDEX IF NOT EXISTS idx_chapters_book_num
  ON public.chapters (book_id, number);

CREATE INDEX IF NOT EXISTS idx_cross_references_lookup
  ON public.cross_references (from_book_id, from_chapter, votes DESC, from_verse);

CREATE INDEX IF NOT EXISTS idx_commentary_entries_chapter_commentary
  ON public.commentary_entries (chapter_id, commentary_id, from_verse);

CREATE INDEX IF NOT EXISTS idx_verse_highlights_user_book_chapter
  ON public.verse_highlights (user_id, book_id, chapter_num);

CREATE INDEX IF NOT EXISTS idx_verse_notes_user_book_chapter
  ON public.verse_notes (user_id, book_id, chapter_num);

-- ── 2. Atomic Highlight Replacement RPC ───────────────────────────────────────

CREATE OR REPLACE FUNCTION public.replace_verse_highlights(
  p_delete_ids uuid[],
  p_inserts jsonb
)
RETURNS SETOF public.verse_highlights
LANGUAGE plpgsql
SECURITY INVOKER
AS $$
DECLARE
  v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  IF p_delete_ids IS NOT NULL AND array_length(p_delete_ids, 1) > 0 THEN
    DELETE FROM public.verse_highlights
    WHERE id = ANY(p_delete_ids)
      AND user_id = v_uid;
  END IF;

  IF p_inserts IS NULL OR jsonb_array_length(p_inserts) = 0 THEN
    RETURN;
  END IF;

  RETURN QUERY
  INSERT INTO public.verse_highlights (
    user_id,
    book_id,
    chapter_num,
    from_verse_num,
    from_off,
    to_verse_num,
    to_off,
    color
  )
  SELECT
    v_uid,
    (elem->>'book_id')::int,
    (elem->>'chapter_num')::int,
    (elem->>'from_verse_num')::int,
    (elem->>'from_off')::int,
    (elem->>'to_verse_num')::int,
    (elem->>'to_off')::int,
    elem->>'color'
  FROM jsonb_array_elements(p_inserts) AS elem
  RETURNING *;
END;
$$;

-- ── 3. Transactional Note Block Reorder RPC ───────────────────────────────────

CREATE OR REPLACE FUNCTION public.reorder_note_blocks(p_updates jsonb)
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
AS $$
BEGIN
  UPDATE public.note_blocks nb
  SET
    position = (u->>'position')::int,
    updated_at = now()
  FROM jsonb_array_elements(p_updates) AS u
  WHERE nb.id = (u->>'id')::uuid;
END;
$$;

-- ── 4. Single-Query Chapter Cross-References + Target Verse Text RPC ──────────

CREATE OR REPLACE FUNCTION public.get_chapter_cross_refs(
  p_book_id int,
  p_chapter int,
  p_translation_id int,
  p_min_votes int DEFAULT 3
)
RETURNS TABLE (
  id int,
  from_book_id int,
  from_chapter int,
  from_verse int,
  to_book_id int,
  to_chapter int,
  to_verse_start int,
  to_verse_end int,
  votes int,
  target_verse_text text
)
LANGUAGE sql
STABLE
SECURITY INVOKER
AS $$
  SELECT
    cr.id,
    cr.from_book_id,
    cr.from_chapter,
    cr.from_verse,
    cr.to_book_id,
    cr.to_chapter,
    cr.to_verse_start,
    cr.to_verse_end,
    cr.votes,
    v.text AS target_verse_text
  FROM public.cross_references cr
  LEFT JOIN public.chapters ch
    ON ch.book_id = cr.to_book_id AND ch.number = cr.to_chapter
  LEFT JOIN public.verses v
    ON v.chapter_id = ch.id
   AND v.translation_id = p_translation_id
   AND v.number = cr.to_verse_start
  WHERE cr.from_book_id = p_book_id
    AND cr.from_chapter = p_chapter
    AND cr.votes >= p_min_votes
  ORDER BY cr.from_verse, cr.votes DESC;
$$;

-- ── 5. Parameterized Lexicon Search RPC (prevents PostgREST filter injection) ─

CREATE OR REPLACE FUNCTION public.search_lexicon(
  p_query text,
  p_language text DEFAULT NULL,
  p_limit int DEFAULT 20
)
RETURNS SETOF public.lexicons
LANGUAGE sql
STABLE
SECURITY INVOKER
AS $$
  SELECT *
  FROM public.lexicons
  WHERE (p_language IS NULL OR language = p_language)
    AND (
      word ILIKE '%' || p_query || '%'
      OR definition ILIKE '%' || p_query || '%'
    )
  LIMIT GREATEST(1, LEAST(p_limit, 100));
$$;
