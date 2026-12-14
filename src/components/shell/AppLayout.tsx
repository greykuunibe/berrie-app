import { useEffect } from "react";
import { useOutlet } from "react-router-dom";
import { isTauri } from "@tauri-apps/api/core";
import { WindowTitleBar } from "./WindowTitleBar";
import { NavBreadcrumb } from "./NavBreadcrumb";
import { TopBar } from "./TopBar";
import { ProfilePill } from "./ProfilePill";
import { NoteHeaderActions } from "./NoteHeaderBar";
import { useSidePanelStore } from "@/stores/sidePanel.store";
import { useReaderUIStore } from "@/stores/readerUI.store";
import { useNotesStore } from "@/stores/notes.store";
import { Button, FooterBlur } from "@components/primitives";
import { SearchBar } from "./SearchBar";
import { PanelLeft, PanelRight } from "lucide-react";
import { useTabsStore } from "@/stores/tabs.store";
import { BibleLibrary } from "@/pages/BibleLibrary";
import { Notes } from "@/pages/Notes";
import { Reader } from "@/pages/Reader";
import { SettingsDialog } from "@/pages/Settings";
import type { Tab } from "@/types/tabs";

// ── Tab content renderer ──────────────────────────────────────────────────────

function TabContentRenderer({ tab }: { tab: Tab }) {
  switch (tab.type) {
    case "home":
    case "bible-library":
      return <BibleLibrary />;
    case "reader":
      return (
        <Reader
          key={`${tab.id}:${tab.params.bookId ?? ""}`}
          tabId={tab.id}
          bookId={tab.params.bookId}
        />
      );
    case "notes-list":
    case "note":
      return <Notes initialNoteId={tab.params.noteId} />;
    default:
      return null;
  }
}

// ── AppLayout ─────────────────────────────────────────────────────────────────

export function AppLayout() {
  const outlet = useOutlet();
  const tabs = useTabsStore((s) => s.tabs);
  const activeTabId = useTabsStore((s) => s.activeTabId);
  const panelContent = useSidePanelStore((s) => s.content);
  const togglePanel = useSidePanelStore((s) => s.toggle);
  const closePanel = useSidePanelStore((s) => s.close);
  const notes = useNotesStore((s) => s.notes);
  const currentNote = useNotesStore((s) => s.currentNote);

  const activeTab = tabs.find((t) => t.id === activeTabId) ?? tabs[0];
  const isReader = !outlet && activeTab?.type === "reader";
  const isNotesTab =
    !outlet && (activeTab?.type === "notes-list" || activeTab?.type === "note");
  const activeNote =
    isNotesTab && currentNote && !currentNote.is_deleted
      ? notes.find((n) => n.id === currentNote.id && !n.is_deleted) ?? null
      : null;

  const leftPanelOpen = useReaderUIStore((s) => s.leftPanelOpen);
  const toggleLeftPanel = useReaderUIStore((s) => s.toggleLeftPanel);

  useEffect(() => {
    if (!isReader && panelContent !== null) closePanel();
  }, [isReader, panelContent, closePanel]);

  return (
    <>
      <SettingsDialog />
      <WindowTitleBar />
      <div className={`flex gap-2 w-full px-2 bg-surface-2 ${isTauri() ? "h-[calc(100vh-35px)] pb-2 pt-0 " : "h-screen py-2 "}`}>
        <div className="flex flex-col flex-1 min-w-0 bg-surface-0 border border-border-gray-1 rounded-2xl overflow-hidden">
          <TopBar
            left={<NavBreadcrumb />}
            center={
              <SearchBar
                className="w-[clamp(160px,35vw,480px)]"
                placeholder={activeNote ? activeNote.title.trim() || "Untitled" : "Search"}
                centerPlaceholder={Boolean(activeNote)}
              />
            }
            right={
              <div className="flex items-center gap-2">
                {activeNote && <NoteHeaderActions note={activeNote} />}
                <ProfilePill />
                {isReader && (
                  <Button
                    variant="ghost"
                    size="sm"
                    iconButton
                    iconSize={18}
                    icon={PanelLeft}
                    iconColor={leftPanelOpen ? "brand" : "primary"}
                    onClick={toggleLeftPanel}
                  />
                )}
                {isReader && (
                  <Button
                    variant="ghost"
                    size="sm"
                    iconButton
                    iconSize={18}
                    icon={PanelRight}
                    iconColor={panelContent === "resources" ? "brand" : "primary"}
                    onClick={() => togglePanel("resources")}
                  />
                )}
              </div>
            }
          />

          {/* Content */}
          <div className="flex flex-row flex-1 min-w-0 min-h-0">
            <div className="relative flex-1 min-h-0">
              <FooterBlur />
              <div className="h-full overflow-hidden">
                {outlet ?? <TabContentRenderer tab={activeTab} />}
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
