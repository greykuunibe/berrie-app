import { useState, useRef } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { ButtonTrigger, ResourceCard } from "@components/primitives";
import { useBibleStore } from "@/stores/bible.store";
import { useResourcesStore } from "@/stores/resources.store";
import type { Translation } from "@/types";

function TranslationMenu({
  translations,
  selectedId,
  onSelect,
  onClose,
  pos,
}: {
  translations: Translation[];
  selectedId: number | null;
  onSelect: (id: number) => void;
  onClose: () => void;
  pos: { top: number; right: number };
}) {
  const localTranslationIds = useResourcesStore((s) => s.localTranslationIds);
  const downloadTranslation = useResourcesStore((s) => s.downloadTranslation);
  const removeTranslation = useResourcesStore((s) => s.removeTranslation);
  return createPortal(
    <>
      <div className="fixed inset-0 z-1000" onClick={onClose} />
      <motion.div
        className="fixed z-1001 flex flex-col gap-1 p-1 bg-surface-1 border border-border-gray-1 element-box-shadow rounded-xl w-80 max-h-80 overflow-y-auto scrollbar-none"
        initial={{ opacity: 0, scale: 0.96, y: -4 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: -4, transition: { duration: 0.1, ease: [0.16, 1, 0.3, 1] } }}
        transition={{ duration: 0.15, ease: [0.16, 1, 0.3, 1] }}
        style={{ top: pos.top, right: pos.right }}
      >
        {translations.map(t => (
          <ResourceCard
            key={t.id}
            abbr={t.abbreviation}
            title={t.title}
            subtitle={t.license ?? undefined}
            isSelected={t.id === selectedId}
            isLocal={localTranslationIds.includes(t.id)}
            onSelect={() => { onSelect(t.id); onClose(); }}
            onDownload={() => downloadTranslation(t.id)}
            onRemove={() => removeTranslation(t.id)}
          />
        ))}
      </motion.div>
    </>,
    document.body,
  );
}

export function ChapterPanelActions() {
  const translations      = useBibleStore(s => s.translations);
  const activeTranslation = useBibleStore(s => s.activeTranslation);
  const setActive         = useBibleStore(s => s.setActiveTranslation);
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuPos, setMenuPos]   = useState({ top: 0, right: 0 });
  const triggerRef = useRef<HTMLDivElement>(null);

  function handleTrigger() {
    if (triggerRef.current) {
      const r = triggerRef.current.getBoundingClientRect();
      setMenuPos({ top: r.bottom + 6, right: window.innerWidth - r.right });
    }
    setMenuOpen(v => !v);
  }

  return (
    <div ref={triggerRef}>
      <ButtonTrigger variant="primary" open={menuOpen} onClick={handleTrigger}>
        {activeTranslation?.abbreviation ?? "Translation"}
      </ButtonTrigger>
      <AnimatePresence>
        {menuOpen && (
        <TranslationMenu
          translations={translations}
          selectedId={activeTranslation?.id ?? null}
          onSelect={(id) => {
            const t = translations.find(t => t.id === id);
            if (t) setActive(t);
            setMenuOpen(false);
          }}
          onClose={() => setMenuOpen(false)}
          pos={menuPos}
        />
        )}
      </AnimatePresence>
    </div>
  );
}
