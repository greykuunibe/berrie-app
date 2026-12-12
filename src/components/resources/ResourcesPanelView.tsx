import { useState } from "react";
import { EmptyState, ResourceCard } from "@components/primitives";
import { Commentary, Concordance, Lexicon, Map, Resources } from "@Icons";
import {
  ResourcePanelToggleBar,
  type ResourceCategoryTab,
} from "./ResourcePanelToggleBar";

export interface ResourceCatalogItem {
  id: string;
  abbr: string;
  title: string;
  subtitle?: string;
  category: Exclude<ResourceCategoryTab, "all">;
  isLocal?: boolean;
}

export interface ResourcesPanelViewProps {
  items?: ResourceCatalogItem[];
  activeTab?: ResourceCategoryTab;
  onTabChange?: (tab: ResourceCategoryTab) => void;
  selectedId?: string | null;
  onSelect?: (item: ResourceCatalogItem) => void;
  empty?: boolean;
  onBrowseResources?: () => void;
  className?: string;
}

const DEFAULT_RESOURCES: ResourceCatalogItem[] = [
  { id: "mhc", abbr: "MHC", title: "Matthew Henry Commentary", subtitle: "Complete Whole Bible", category: "commentary", isLocal: true },
  { id: "gill", abbr: "GILL", title: "John Gill's Exposition", subtitle: "Verse-by-verse", category: "commentary", isLocal: true },
  { id: "barnes", abbr: "BAR", title: "Barnes' Notes", subtitle: "OT & NT Study Notes", category: "commentary", isLocal: false },
  { id: "jfb", abbr: "JFB", title: "Jamieson-Fausset-Brown", subtitle: "Critical & Explanatory", category: "commentary", isLocal: false },
  { id: "bdb", abbr: "BDB", title: "Brown-Driver-Briggs", subtitle: "Hebrew & English Lexicon", category: "lexicon", isLocal: true },
  { id: "thayer", abbr: "THY", title: "Thayer's Greek Lexicon", subtitle: "New Testament Greek", category: "lexicon", isLocal: false },
  { id: "strongs", abbr: "STR", title: "Strong's Concordance", subtitle: "Hebrew & Greek Numbers", category: "concordance", isLocal: true },
  { id: "nave", abbr: "NAV", title: "Nave's Topical Bible", subtitle: "Topical Concordance", category: "concordance", isLocal: false },
  { id: "exodus-map", abbr: "MAP", title: "Route of the Exodus", subtitle: "Ancient Near East", category: "maps", isLocal: false },
  { id: "paul-map", abbr: "MAP", title: "Paul's Missionary Journeys", subtitle: "First Century Mediterranean", category: "maps", isLocal: false },
];

const CATEGORY_META: Record<
  Exclude<ResourceCategoryTab, "all">,
  { label: string; icon: typeof Commentary }
> = {
  commentary: { label: "Commentary", icon: Commentary },
  lexicon: { label: "Lexicon", icon: Lexicon },
  concordance: { label: "Concordance", icon: Concordance },
  maps: { label: "Maps", icon: Map },
};

/**
 * Figma `Resources Panel` — supports `Empty`, `All` (grouped 2-col grids), `Commentary`, `Lexicon`, `Concordance`, and `Maps`.
 */
export function ResourcesPanelView({
  items = DEFAULT_RESOURCES,
  activeTab: controlledTab,
  onTabChange,
  selectedId: controlledSelectedId,
  onSelect,
  empty = false,
  onBrowseResources,
  className,
}: ResourcesPanelViewProps) {
  const [internalTab, setInternalTab] = useState<ResourceCategoryTab>("all");
  const [internalSelected, setInternalSelected] = useState<string | null>(
    items[0]?.id ?? null,
  );

  const tab = controlledTab ?? internalTab;
  const selectedId =
    controlledSelectedId !== undefined ? controlledSelectedId : internalSelected;

  function handleTab(next: ResourceCategoryTab) {
    if (controlledTab === undefined) setInternalTab(next);
    onTabChange?.(next);
  }

  function handleSelect(item: ResourceCatalogItem) {
    if (controlledSelectedId === undefined) setInternalSelected(item.id);
    onSelect?.(item);
  }

  const visibleItems = empty ? [] : items;

  const groupedCategories: Array<Exclude<ResourceCategoryTab, "all">> =
    tab === "all" ? ["commentary", "lexicon", "concordance", "maps"] : [tab];

  return (
    <div
      className={[
        "flex flex-col gap-6 w-full p-5 rounded-xl bg-surface-0 border border-border-gray-1",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <div className="flex items-center justify-center w-full overflow-x-auto">
        <ResourcePanelToggleBar value={tab} onChange={handleTab} />
      </div>

      {visibleItems.length === 0 ? (
        <div className="flex items-center justify-center py-10">
          <EmptyState
            icon={Resources}
            title="No Resources here"
            description="Download commentaries, lexicons, concordances, or maps to study alongside scripture."
            action={
              onBrowseResources
                ? { label: "Browse Resources", onClick: onBrowseResources }
                : undefined
            }
          />
        </div>
      ) : (
        <div className="flex flex-col gap-6">
          {groupedCategories.map((cat) => {
            const catItems = visibleItems.filter((i) => i.category === cat);
            const meta = CATEGORY_META[cat];
            if (tab === "all" && catItems.length === 0) return null;

            return (
              <div key={cat} className="flex flex-col gap-3">
                <h3 className="text-sm font-medium text-text-muted px-1">
                  {meta.label}
                </h3>
                {catItems.length > 0 ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {catItems.map((item) => (
                      <ResourceCard
                        key={item.id}
                        abbr={item.abbr}
                        title={item.title}
                        subtitle={item.subtitle}
                        variant="elevated"
                        isSelected={selectedId === item.id}
                        isLocal={item.isLocal}
                        onSelect={() => handleSelect(item)}
                      />
                    ))}
                  </div>
                ) : (
                  <div className="py-8">
                    <EmptyState
                      icon={meta.icon}
                      title={`No ${meta.label} here`}
                      description={`No ${meta.label.toLowerCase()} resources have been added yet.`}
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
