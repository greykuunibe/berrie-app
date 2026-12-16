import { useEffect, useRef, useState } from "react";
import { useOutlet } from "react-router-dom";
import { isTauri } from "@tauri-apps/api/core";
import { WindowTitleBar } from "./WindowTitleBar";
import { AppSidebar } from "./AppSidebar";
import { AppPageContainer } from "./AppPageContainer";
import { TopBar } from "./TopBar";
import { ProfilePill } from "./ProfilePill";
import { NoteHeaderActions } from "./NoteHeaderBar";
import { useSidePanelStore } from "@/stores/sidePanel.store";
import { useReaderUIStore } from "@/stores/readerUI.store";
import { useNotesStore } from "@/stores/notes.store";
import { Button } from "@components/primitives";
import { SearchBar } from "./SearchBar";
import { ArrowLeft, PanelLeft, PanelRight } from "lucide-react";
import { useTabsStore } from "@/stores/tabs.store";
import { useUIStore } from "@/stores/ui.store";
import { useSettingsStore } from "@/stores/settings.store";
import { BibleLibrary } from "@/pages/BibleLibrary";
import { AllPage } from "@/pages/AllPage";
import { Notes } from "@/pages/Notes";
import { Reader } from "@/pages/Reader";
import { SettingsDialog } from "@/pages/Settings";
import type { Tab } from "@/types/tabs";

// ── Tab content renderer ──────────────────────────────────────────────────────

function TabContentRenderer({ tab }: { tab: Tab }) {
  const showDeletedNotes = useUIStore((s) => s.showDeletedNotes);

  switch (tab.type) {
    case "home":
      return <AllPage />;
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
      return (
        <Notes
          initialNoteId={tab.params.noteId}
          showDeleted={showDeletedNotes}
        />
      );
    default:
      return null;
  }
}

// ── AppLayout ─────────────────────────────────────────────────────────────────

export function AppLayout() {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const outlet = useOutlet();
  const theme = useUIStore((s) => s.theme);
  const highContrast = useSettingsStore((s) => s.highContrast);
  const startupBehavior = useSettingsStore((s) => s.startupBehavior);
  const defaultPage = useSettingsStore((s) => s.defaultPage);
  const tabs = useTabsStore((s) => s.tabs);
  const activeTabId = useTabsStore((s) => s.activeTabId);
  const activateTab = useTabsStore((s) => s.activateTab);
  const openTab = useTabsStore((s) => s.openTab);
  const panelContent = useSidePanelStore((s) => s.content);
  const togglePanel = useSidePanelStore((s) => s.toggle);
  const closePanel = useSidePanelStore((s) => s.close);
  const notes = useNotesStore((s) => s.notes);
  const currentNote = useNotesStore((s) => s.currentNote);
  const noteMetaById = useNotesStore((s) => s.metaByNote);
  const selectNote = useNotesStore((s) => s.selectNote);

  useEffect(() => {
    const root = document.documentElement;
    const systemTheme = window.matchMedia("(prefers-color-scheme: dark)");
    const applyAppearance = () => {
      const isDark = theme === "dark" || (theme === "system" && systemTheme.matches);
      root.dataset.theme = isDark ? "dark" : "light";
      root.dataset.highContrast = String(highContrast);
    };

    applyAppearance();
    if (theme !== "system") return;

    systemTheme.addEventListener("change", applyAppearance);
    return () => systemTheme.removeEventListener("change", applyAppearance);
  }, [highContrast, theme]);

  const activeTab = tabs.find((t) => t.id === activeTabId) ?? tabs[0];
  const isReader = !outlet && activeTab?.type === "reader";
  const previousNonReaderTabId = useRef<string | null>(null);
  const startupSettingsApplied = useRef(false);

  useEffect(() => {
    if (startupSettingsApplied.current) return;
    startupSettingsApplied.current = true;
    if (startupBehavior !== "default" || defaultPage === "last-visited") return;

    if (defaultPage === "recents") {
      openTab({ type: "home", label: "Home", params: {} });
    } else if (defaultPage === "notes") {
      openTab({ type: "notes-list", label: "Notes", params: {} });
    } else {
      openTab({ type: "bible-library", label: "Bible", params: {} });
    }
  }, [defaultPage, openTab, startupBehavior]);

  useEffect(() => {
    if (!isReader && activeTab) previousNonReaderTabId.current = activeTab.id;
  }, [activeTab?.id, isReader]);

  function handleReaderBack() {
    const previousTab = tabs.find(
      (tab) => tab.id === previousNonReaderTabId.current && tab.type !== "reader",
    );
    if (previousTab) {
      activateTab(previousTab.id);
      return;
    }
    openTab({ type: "bible-library", label: "Bible Library", params: {} });
  }

  const isNotesTab =
    !outlet && (activeTab?.type === "notes-list" || activeTab?.type === "note");
  const activeNote =
    isNotesTab && currentNote && !currentNote.is_deleted
      ? notes.find((n) => n.id === currentNote.id && !n.is_deleted) ?? null
      : null;
  const isNoteEditor = Boolean(activeNote);
  const showAppSidebar = !activeNote && !isReader;

  function handleNoteBack() {
    if (!activeNote) return;
    const parentNoteId = noteMetaById[activeNote.id]?.parentNoteId;
    const parentNote = parentNoteId
      ? notes.find((note) => note.id === parentNoteId && !note.is_deleted)
      : null;
    selectNote(parentNote ?? null);
  }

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
        <div className={`grid flex-1 min-h-0 min-w-0 ${showAppSidebar ? "grid-cols-[auto_minmax(0,1fr)]" : "grid-cols-1"} grid-rows-[auto_minmax(0,1fr)] overflow-hidden rounded-2xl border border-border-gray-1 bg-surface-0`}>
          <TopBar
            className="col-span-full"
            left={isReader || isNoteEditor ? (
              <Button
                variant="ghost"
                size="sm"
                iconButton
                iconSize={18}
                icon={ArrowLeft}
                className="hover:bg-surface-2"
                aria-label="Go back"
                onClick={isReader ? handleReaderBack : handleNoteBack}
              />
            ) : showAppSidebar ? (
              <Button
                variant="ghost"
                size="sm"
                iconButton
                iconSize={18}
                icon={PanelLeft}
                className="hover:bg-surface-2"
                aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
                aria-expanded={!sidebarCollapsed}
                onClick={() => setSidebarCollapsed((value) => !value)}
              />
            ) : undefined}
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

          {showAppSidebar && <AppSidebar collapsed={sidebarCollapsed} />}
          <AppPageContainer
            fullBleed={Boolean(activeNote) || isReader}
            scrollable={!isReader}
            showFooterBlur={!isReader}
          >
            {outlet ?? <TabContentRenderer tab={activeTab} />}
          </AppPageContainer>
        </div>
      </div>
    </>
  );
}
