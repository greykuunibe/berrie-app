import { Icon } from "@components/primitives";
import { Add, Bible, Grid, Notes, FilesIcon } from "@Icons";
import { useNotesStore } from "@/stores/notes.store";
import { useTabsStore } from "@/stores/tabs.store";

type SidebarDestination = "home" | "bible" | "notes";

interface AppSidebarProps {
  collapsed: boolean;
}

export function AppSidebar({ collapsed }: AppSidebarProps) {
  const tabs = useTabsStore((s) => s.tabs);
  const activeTabId = useTabsStore((s) => s.activeTabId);
  const openTab = useTabsStore((s) => s.openTab);
  const createNote = useNotesStore((s) => s.createNote);
  const selectNote = useNotesStore((s) => s.selectNote);

  const activeTab = tabs.find((tab) => tab.id === activeTabId) ?? tabs[0];
  const activeDestination: SidebarDestination =
    activeTab?.type === "notes-list" || activeTab?.type === "note"
      ? "notes"
      : activeTab?.type === "reader" || activeTab?.type === "bible-library"
        ? "bible"
        : "home";

  async function handleCreateNote() {
    const note = await createNote("Untitled");
    if (!note) return;
    selectNote(note);
    openTab({ type: "notes-list", label: "Notes", params: { noteId: note.id } });
  }

  function handleNavigate(destination: SidebarDestination) {
    if (destination === "home") {
      openTab({ type: "home", label: "Home", params: {} });
      return;
    }
    if (destination === "bible") {
      openTab({ type: "bible-library", label: "Bible Library", params: {} });
      return;
    }
    selectNote(null);
    openTab({ type: "notes-list", label: "Notes", params: {} });
  }

  const navItems = [
    { id: "home" as const, label: "Home", icon: FilesIcon },
    { id: "bible" as const, label: "Bible", icon: Bible },
    { id: "notes" as const, label: "Notes", icon: Notes },
  ];

  return (
    <aside
      aria-label="App sidebar"
      aria-hidden={collapsed}
      className={`flex h-full min-w-0 shrink-0 flex-col overflow-hidden bg-surface-0 transition-[width,padding] duration-200 ${collapsed ? "w-0 border-0 p-0" : "w-72 px-3 py-3"}`}
    >
      {!collapsed && (
        <nav aria-label="Main navigation" className="mt-2 flex flex-col gap-0.5">
          <button
            type="button"
            aria-label="New Note"
            onClick={() => void handleCreateNote()}
            className="mb-2 flex h-8 w-full items-center gap-3 rounded-lg px-3 text-sm font-medium text-text-muted transition-colors hover:bg-surface-2 hover:text-text-primary"
          >
            <Icon icon={Add} size={18} color="muted" />
            <span>New Note</span>
          </button>

          {navItems.map((item) => {
            const active = activeDestination === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={active ? "page" : undefined}
                onClick={() => handleNavigate(item.id)}
                className={`flex h-8 w-full items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors ${active ? "bg-surface-2 text-text-primary" : "text-text-muted hover:bg-surface-2 hover:text-text-primary"}`}
              >
                <Icon icon={item.icon} size={18} color="muted" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      )}
    </aside>
  );
}
