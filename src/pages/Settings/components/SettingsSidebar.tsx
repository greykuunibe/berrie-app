import { Input } from "@components/primitives";
import { Info, Search } from "@Icons";
import type { SettingsDialogSection } from "@/stores/ui.store";
import { SIDEBAR_GROUPS } from "../constants";
import { SettingsSidebarNavItem } from "./SettingsSidebarNavItem";

export interface SettingsSidebarProps {
  selectedSection: SettingsDialogSection;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  onSelectSection: (section: SettingsDialogSection) => void;
}

export function SettingsSidebar({
  selectedSection,
  searchQuery,
  onSearchChange,
  onSelectSection,
}: SettingsSidebarProps) {
  const normalizedSearch = searchQuery.trim().toLowerCase();
  const aboutVisible = !normalizedSearch || "about".includes(normalizedSearch);

  const visibleGroups = SIDEBAR_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) =>
      `${group.label} ${item.label}`.toLowerCase().includes(normalizedSearch),
    ),
  })).filter((group) => group.items.length > 0);

  return (
    <aside
      aria-label="Settings sections"
      className="flex h-full w-64 shrink-0 flex-col gap-4 overflow-y-auto border-r border-border-gray-1 bg-surface-0 px-3 py-4"
    >
      <Input
        type="search"
        icon={Search}
        placeholder="Search settings"
        aria-label="Search settings"
        value={searchQuery}
        onChange={(event) => onSearchChange(event.target.value)}
        className="rounded-lg"
      />

      <nav aria-label="Settings" className="flex flex-1 flex-col gap-4">
        {visibleGroups.map((group, groupIndex) => (
          <section
            key={group.label || `settings-group-${groupIndex}`}
            className="flex flex-col gap-1"
          >
            {group.label && (
              <h2 className="px-2 pt-1 text-xs font-semibold text-text-muted">
                {group.label}
              </h2>
            )}
            <div className="flex flex-col gap-0.5">
              {group.items.map((item) => (
                <SettingsSidebarNavItem
                  key={item.section}
                  label={item.label}
                  icon={item.icon}
                  selected={selectedSection === item.section}
                  onClick={() => onSelectSection(item.section)}
                />
              ))}
            </div>
          </section>
        ))}

        {visibleGroups.length === 0 && !aboutVisible && (
          <p className="px-2 py-3 text-sm text-text-muted">
            No settings found.
          </p>
        )}
      </nav>

      {aboutVisible && (
        <div className="border-t border-border-gray-1 pt-3">
          <SettingsSidebarNavItem
            label="About"
            icon={Info}
            selected={selectedSection === "about"}
            onClick={() => onSelectSection("about")}
          />
        </div>
      )}
    </aside>
  );
}
