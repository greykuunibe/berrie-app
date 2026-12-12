import { useMemo } from "react";
import { Button } from "@components/primitives";
import { ChevronLeft } from "@Icons";
import type { NoteBlock, NoteBlockType } from "@/types";

interface NoteOutlinePaneProps {
  noteTitle: string;
  backLabel: string;
  blocks: NoteBlock[];
  activeHeadingId: string | null;
  onBack: () => void;
  onJumpToTop: () => void;
  onJumpToBlock: (blockId: string) => void;
}

const HEADING_TYPES = new Set<NoteBlockType>([
  "title",
  "subtitle",
  "h1",
  "h2",
  "h3",
]);

function getIndentClass(type: NoteBlockType): string {
  if (type === "h3") return "pl-9 pr-3";
  return "pl-6 pr-3";
}

export function NoteOutlinePane({
  noteTitle,
  backLabel,
  blocks,
  activeHeadingId,
  onBack,
  onJumpToTop,
  onJumpToBlock,
}: NoteOutlinePaneProps) {
  const headings = useMemo(
    () =>
      blocks
        .filter((b) => HEADING_TYPES.has(b.type))
        .map((b) => ({
          id: b.id,
          type: b.type,
          text:
            typeof b.content?.text === "string" ? b.content.text.trim() : "",
        }))
        .filter((h) => h.text.length > 0),
    [blocks],
  );

  const isTopActive = activeHeadingId === null || activeHeadingId === "top";

  return (
    <aside
      aria-label="Note navigation"
      className="w-[240px] lg:w-[272px] xl:w-[300px] max-w-[320px] shrink-0 h-full bg-surface-0 px-2 py-4 flex flex-col items-start gap-8 overflow-y-auto"
    >
      <div className="flex flex-col items-start w-full">
        {/* Back pill button */}
        <div className="mb-1">
          <Button
            variant="ghost"
            size="md"
            icon={ChevronLeft}
            iconSize={16}
            iconColor="muted"
            onClick={onBack}
            className="font-normal"
          >
            <span className="truncate max-w-[180px]">{backLabel}</span>
          </Button>
        </div>

        {/* Document title entry (pl-3) */}
        <button
          type="button"
          onClick={onJumpToTop}
          className={`w-full h-[30px] pl-3 pr-3 rounded-full flex items-center text-left text-sm font-normal leading-[18px] transition-colors cursor-pointer hover:bg-surface-2 ${
            isTopActive ? "text-text-brand" : "text-text-primary"
          }`}
        >
          <span className="truncate">{noteTitle || "Untitled"}</span>
        </button>

        {/* Heading outline tree */}
        {headings.map((h) => {
          const active = activeHeadingId === h.id;
          return (
            <button
              key={h.id}
              type="button"
              onClick={() => onJumpToBlock(h.id)}
              className={`w-full h-[30px] rounded-full flex items-center text-left text-sm font-normal leading-[18px] transition-colors cursor-pointer hover:bg-surface-2 ${getIndentClass(
                h.type,
              )} ${active ? "text-text-brand" : "text-text-primary"}`}
            >
              <span className="truncate">{h.text}</span>
            </button>
          );
        })}
      </div>
    </aside>
  );
}
