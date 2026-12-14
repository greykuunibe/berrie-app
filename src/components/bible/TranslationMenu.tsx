import { useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ButtonTrigger } from "@components/primitives";
import { MenuItem } from "@components/primitives/MenuItem";
import { BibleVersionMenu } from "@components/resources";
import { useBibleStore } from "@/stores/bible.store";
import { useResourcesStore } from "@/stores/resources.store";

const MENU_MAX = 5;

export function TranslationMenu() {
  const [open, setOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [pos, setPos] = useState({ top: 0, left: 0 });
  const [morePos, setMorePos] = useState({ top: 0, left: 0 });
  const anchorRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  const translations = useBibleStore((s) => s.translations);
  const activeTranslation = useBibleStore((s) => s.activeTranslation);
  const setActiveTranslation = useBibleStore((s) => s.setActiveTranslation);
  const localTranslationIds = useResourcesStore((s) => s.localTranslationIds);
  const downloadProgressMap = useResourcesStore((s) => s.downloadProgress);
  const downloadTranslation = useResourcesStore((s) => s.downloadTranslation);
  const pauseDownload = useResourcesStore((s) => s.pauseDownload);
  const removeTranslation = useResourcesStore((s) => s.removeTranslation);

  const sorted = [
    ...translations.filter((t) => t.id === activeTranslation?.id),
    ...translations.filter((t) => t.id !== activeTranslation?.id),
  ];
  const visible = sorted.slice(0, MENU_MAX);
  const hidden = sorted.slice(MENU_MAX);

  function toVersionItem(t: typeof translations[number]) {
    const progress = downloadProgressMap[`translation:${t.id}`];
    const downloadStatus = progress
      ? progress.paused
        ? ("paused" as const)
        : ("downloading" as const)
      : ("idle" as const);
    return {
      id: t.id,
      abbr: t.abbreviation,
      title: t.title,
      subtitle: progress
        ? progress.paused
          ? `Paused · ${progress.percent}%`
          : `Downloading · ${progress.percent}%`
        : (t.license ?? undefined),
      isLocal: localTranslationIds.includes(t.id),
      downloadStatus,
      downloadProgress: progress?.percent ?? 0,
    };
  }

  function handleToggle() {
    if (!open && anchorRef.current) {
      const r = anchorRef.current.getBoundingClientRect();
      const panelW = 340; // w-85
      setPos({ top: r.bottom + 4, left: Math.max(8, r.right - panelW) });
    }
    setOpen((v) => !v);
    setMoreOpen(false);
  }

  function handleMore() {
    if (panelRef.current) {
      const r = panelRef.current.getBoundingClientRect();
      setMorePos({ top: r.top, left: r.right + 4 });
    }
    setMoreOpen((v) => !v);
  }

  function selectById(id: string | number) {
    const t = translations.find((item) => item.id === Number(id));
    if (t) setActiveTranslation(t);
    setOpen(false);
    setMoreOpen(false);
  }

  function closeAll() {
    setOpen(false);
    setMoreOpen(false);
  }

  return (
    <div ref={anchorRef}>
      <ButtonTrigger open={open} variant="secondary" onClick={handleToggle} width={76}>
        {activeTranslation?.abbreviation ?? "KJV"}
      </ButtonTrigger>

      {open && createPortal(
        <>
          <div className="fixed inset-0 z-998" onClick={closeAll} />
          <div
            ref={panelRef}
            className="fixed z-999"
            style={{ top: pos.top, left: pos.left }}
          >
            <BibleVersionMenu
              versions={visible.map(toVersionItem)}
              selectedId={activeTranslation?.id ?? null}
              onSelect={selectById}
              onDownload={(id) => void downloadTranslation(Number(id))}
              onPause={(id) => pauseDownload(`translation:${Number(id)}`)}
              onResume={(id) => void downloadTranslation(Number(id))}
              onRemove={(id) => void removeTranslation(Number(id))}
              footer={hidden.length > 0 ? <MenuItem label="More..." onClick={handleMore} /> : undefined}
              className="w-85 p-1"
            />
          </div>
          {moreOpen && (
            <div
              className="fixed z-999"
              style={{ top: morePos.top, left: morePos.left }}
            >
              <BibleVersionMenu
                versions={hidden.map(toVersionItem)}
                selectedId={activeTranslation?.id ?? null}
                onSelect={selectById}
                onDownload={(id) => void downloadTranslation(Number(id))}
                onPause={(id) => pauseDownload(`translation:${Number(id)}`)}
                onResume={(id) => void downloadTranslation(Number(id))}
                onRemove={(id) => void removeTranslation(Number(id))}
                className="w-85 p-1"
              />
            </div>
          )}
        </>,
        document.body
      )}
    </div>
  );
}
