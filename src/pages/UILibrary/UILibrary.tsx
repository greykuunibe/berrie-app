import { useMemo, useState } from "react";
import {
  Button,
  ButtonTrigger,
  EmptyState,
  FeatureCover,
  Icon,
  Input,
  Loading,
  Menu,
  MenuDivider,
  MenuItem,
  NumberButton,
  OTPInput,
  ResourceCard,
  ToggleGroup,
  VerseCard,
} from "@components/primitives";
import {
  AddNoteBadge,
  ChapterBlock,
  CVSelector,
  NoteSelectToolbar,
  ResourcesPanelActions,
  ResourcesPanelContent,
  VerseBlock,
} from "@components/bible";
import { ProfilePill, TopBar } from "@components/shell";
import { SearchBar } from "@components/shell/SearchBar";
import { BibleVersionMenu, ResourcePanelToggleBar } from "@components/resources";
import { HeadingBlock, BodyTextBlock, ListItemBlock, DividerBlock } from "@components/notes";
import type { ResourceCategoryTab } from "@components/resources";
import { ComponentShowcase } from "./ComponentShowcase";
import * as IconSet from "@components/primitives/Icons/Icons";
import type { IconComponent } from "@components/primitives/Icons";
import { PanelLeft } from "lucide-react";
import {
  Add,
  Bible,
  Delete,
  Favorite,
  Grid,
  Notes,
  Search,
  Table,
} from "@Icons";
import type { Verse } from "@/types";

const ALL_ICONS = Object.entries(IconSet) as [string, IconComponent][];

const MOCK_VERSES: Verse[] = [
  { id: 1, number: 1, text: "In the beginning God created the heaven and the earth.", chapter_id: 1, translation_id: 1 },
  { id: 2, number: 2, text: "And the earth was without form, and void; and darkness was upon the face of the deep.", chapter_id: 1, translation_id: 1 },
  { id: 3, number: 3, text: "And God said, Let there be light: and there was light.", chapter_id: 1, translation_id: 1 },
];

const CATALOG_GROUPS = [
  {
    label: "Primitives",
    items: [
      { id: "button", label: "Button" },
      { id: "toggle-group", label: "Toggle group" },
      { id: "input", label: "Input" },
      { id: "otp", label: "OTP input" },
      { id: "button-trigger", label: "Button trigger" },
      { id: "number-button", label: "Number button" },
      { id: "feature-cover", label: "Feature cover" },
      { id: "verse-card", label: "Verse card" },
      { id: "nav-item", label: "Nav item" },
      { id: "nav-menu", label: "Nav menu" },
      { id: "empty-state", label: "Empty state" },
      { id: "loading", label: "Loading" },
    ],
  },
  {
    label: "Shell",
    items: [
      { id: "topbar", label: "Top bar" },
      { id: "profile", label: "Profile" },
    ],
  },
  {
    label: "Bible",
    items: [
      { id: "chapter-selector", label: "Chapter selector" },
      { id: "verse-block", label: "Verse block" },
      { id: "chapter-block", label: "Chapter block" },
      { id: "selection-toolbar", label: "Selection toolbar" },
      { id: "add-note", label: "Add note" },
    ],
  },
  {
    label: "Notes",
    items: [
      { id: "note-blocks", label: "Note blocks" },
      { id: "document-body", label: "Document body" },
    ],
  },
  {
    label: "Resources",
    items: [
      { id: "resource-card", label: "Resource card" },
      { id: "bible-version-menu", label: "Bible version menu" },
      { id: "resource-library-tabs", label: "Resource library tabs" },
      { id: "reader-resources", label: "Reader resource panel" },
    ],
  },
  {
    label: "Icons",
    items: [{ id: "icons", label: "Icon set" }],
  },
];

export function UILibrary() {
  const [filter, setFilter] = useState("");
  const [iconQuery, setIconQuery] = useState("");
  const [otp, setOtp] = useState<string[]>(Array(6).fill(""));
  const [toggleValue, setToggleValue] = useState("grid");
  const [selectedNavItem, setSelectedNavItem] = useState(false);
  const [triggerOpen, setTriggerOpen] = useState(false);
  const [selectedChapter, setSelectedChapter] = useState<number | null>(3);
  const [selectedVersion, setSelectedVersion] = useState<string | number>("bsb");
  const [resourceTab, setResourceTab] = useState<ResourceCategoryTab>("all");

  const visibleGroups = useMemo(() => {
    const query = filter.trim().toLowerCase();
    return CATALOG_GROUPS.map((group) => ({
      ...group,
      items: group.items.filter(
        (item) =>
          !query ||
          item.label.toLowerCase().includes(query) ||
          group.label.toLowerCase().includes(query),
      ),
    })).filter((group) => group.items.length > 0);
  }, [filter]);

  const visibleSectionIds = useMemo(
    () => new Set(visibleGroups.flatMap((group) => group.items.map((item) => item.id))),
    [visibleGroups],
  );

  const filteredIcons = useMemo(() => {
    const query = iconQuery.trim().toLowerCase();
    return query
      ? ALL_ICONS.filter(([name]) => name.toLowerCase().includes(query))
      : ALL_ICONS;
  }, [iconQuery]);

  const show = (id: string) => visibleSectionIds.has(id);

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-surface-0 text-text-primary">
      <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center justify-between gap-4 border-b border-border-gray-1 bg-surface-1 px-5">
        <h1 className="shrink-0 text-base font-semibold tracking-tight">UI Library</h1>
        <div className="flex min-w-0 items-center gap-3">
          <div className="w-56">
            <Input
              id="component-filter"
              icon={Search}
              value={filter}
              onChange={(event) => setFilter(event.target.value)}
              placeholder="Filter components"
            />
          </div>
          <Button
            variant="primary"
            size="sm"
            onClick={() => {
              window.location.hash = "/app";
            }}
          >
            Open App
          </Button>
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        <aside className="hidden w-60 shrink-0 overflow-y-auto border-r border-border-gray-1 bg-surface-0 px-3 py-5 lg:block">
          <nav aria-label="Component sections" className="flex flex-col gap-6">
            {visibleGroups.map((group) => (
              <div key={group.label} className="flex flex-col gap-1">
                <h2 className="px-2.5 pb-1 text-[11px] font-semibold uppercase tracking-wide text-text-muted">
                  {group.label}
                </h2>
                {group.items.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() =>
                      document.getElementById(item.id)?.scrollIntoView({
                        behavior: "smooth",
                        block: "start",
                      })
                    }
                    className="cursor-pointer truncate rounded-md px-2.5 py-1.5 text-left text-sm text-text-muted transition-colors hover:bg-surface-2 hover:text-text-primary"
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            ))}
          </nav>
        </aside>

        <main className="min-w-0 flex-1 overflow-y-auto px-5 py-7 sm:px-8">
          <div className="mx-auto flex max-w-6xl flex-col gap-10 pb-20">
            {visibleGroups.map((group) => (
              <section key={group.label} className="scroll-mt-20">
                <h2 className="mb-4 border-b border-border-gray-1 pb-2 text-lg font-semibold tracking-tight">
                  {group.label}
                </h2>
                <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {group.label === "Primitives" && (
                    <>
                      {show("button") && (
                        <ComponentShowcase id="button" title="Button">
                          <div className="flex min-h-20 items-center justify-center">
                            <Button variant="primary" icon={Add}>New Note</Button>
                          </div>
                        </ComponentShowcase>
                      )}
                      {show("toggle-group") && (
                        <ComponentShowcase id="toggle-group" title="Toggle group">
                          <ToggleGroup
                            value={toggleValue}
                            onChange={setToggleValue}
                            options={[
                              { icon: Grid, label: "Grid", value: "grid" },
                              { icon: Table, label: "List", value: "list" },
                            ]}
                          />
                        </ComponentShowcase>
                      )}
                      {show("input") && (
                        <ComponentShowcase id="input" title="Input">
                          <Input
                            id="search-notes"
                            label="Search"
                            icon={Search}
                            placeholder="Search notes"
                          />
                        </ComponentShowcase>
                      )}
                      {show("otp") && (
                        <ComponentShowcase id="otp" title="OTP input">
                          <OTPInput value={otp} onChange={setOtp} />
                        </ComponentShowcase>
                      )}
                      {show("button-trigger") && (
                        <ComponentShowcase id="button-trigger" title="Button trigger">
                          <div className="flex flex-col items-center gap-2">
                            <ButtonTrigger
                              open={triggerOpen}
                              onClick={() => setTriggerOpen((value) => !value)}
                            >
                              Genesis 1
                            </ButtonTrigger>
                            {triggerOpen && (
                              <Menu size="sm">
                                <MenuItem label="Chapter 1" onClick={() => setTriggerOpen(false)} />
                                <MenuItem label="Chapter 2" onClick={() => setTriggerOpen(false)} />
                              </Menu>
                            )}
                          </div>
                        </ComponentShowcase>
                      )}
                      {show("number-button") && (
                        <ComponentShowcase id="number-button" title="Number button">
                          <div className="flex min-h-20 items-center justify-center gap-3">
                            {[1, 2, 3].map((number) => (
                              <NumberButton key={number} value={number} active={number === 3} />
                            ))}
                          </div>
                        </ComponentShowcase>
                      )}
                      {show("feature-cover") && (
                        <ComponentShowcase id="feature-cover" title="Feature cover" className="md:col-span-2 xl:col-span-3">
                          <div className="flex flex-col gap-6">
                            <div>
                              <p className="mb-2 text-xs font-medium text-text-muted">Bible</p>
                              <div className="flex items-end gap-6 overflow-x-auto pb-2">
                                {["Genesis", "Exodus", "Psalms"].map((title) => (
                                  <FeatureCover
                                    key={title}
                                    type="bible"
                                    size="md"
                                    title={title}
                                    preview="In the beginning God created the heavens and the earth."
                                  />
                                ))}
                              </div>
                            </div>
                            <div>
                              <p className="mb-2 text-xs font-medium text-text-muted">Note</p>
                              <div className="flex items-end gap-6 overflow-x-auto pb-2">
                                {["Study Notes", "Sermon Notes", "Prayer Journal"].map((title) => (
                                  <FeatureCover
                                    key={title}
                                    type="note"
                                    size="md"
                                    title={title}
                                    subtitle="Updated today"
                                    preview="The Lord is my shepherd; I shall not want."
                                  />
                                ))}
                              </div>
                            </div>
                          </div>
                        </ComponentShowcase>
                      )}
                      {show("verse-card") && (
                        <ComponentShowcase id="verse-card" title="Verse card">
                          <div className="flex justify-center">
                            <VerseCard
                              reference="Genesis 1:1"
                              translation="KJV"
                              text="In the beginning God created the heaven and the earth."
                            />
                          </div>
                        </ComponentShowcase>
                      )}
                      {show("nav-item") && (
                        <ComponentShowcase id="nav-item" title="Nav item">
                          <MenuItem
                            icon={Bible}
                            label="Bible Library"
                            selected={selectedNavItem}
                            onClick={() => setSelectedNavItem((selected) => !selected)}
                          />
                        </ComponentShowcase>
                      )}
                      {show("nav-menu") && (
                        <ComponentShowcase id="nav-menu" title="Nav menu">
                          <Menu>
                            <MenuItem icon={Bible} label="Open book" onClick={() => {}} />
                            <MenuItem icon={Favorite} label="Add to favorites" onClick={() => {}} />
                            <MenuDivider />
                            <MenuItem icon={Delete} label="Delete note" danger onClick={() => {}} />
                          </Menu>
                        </ComponentShowcase>
                      )}
                      {show("empty-state") && (
                        <ComponentShowcase id="empty-state" title="Empty state">
                          <div className="flex justify-center py-3">
                            <EmptyState
                              icon={Notes}
                              title="No notes yet"
                              action={{ label: "New note", onClick: () => {} }}
                            />
                          </div>
                        </ComponentShowcase>
                      )}
                      {show("loading") && (
                        <ComponentShowcase id="loading" title="Loading">
                          <div className="flex min-h-20 items-center justify-center">
                            <Loading />
                          </div>
                        </ComponentShowcase>
                      )}
                    </>
                  )}

                  {group.label === "Shell" && (
                    <>
                      {show("topbar") && (
                        <ComponentShowcase id="topbar" title="Top bar" className="md:col-span-2 xl:col-span-3">
                          <div className="rounded-lg border border-border-gray-1 bg-surface-1">
                            <TopBar
                              left={
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  iconButton
                                  iconSize={18}
                                  icon={PanelLeft}
                                  aria-label="Toggle sidebar"
                                />
                              }
                              center={
                                <SearchBar
                                  className="w-[clamp(160px,35vw,480px)]"
                                  placeholder="Search"
                                />
                              }
                              right={<ProfilePill />}
                            />
                          </div>
                        </ComponentShowcase>
                      )}
                      {show("profile") && (
                        <ComponentShowcase id="profile" title="Profile icon">
                          <div className="flex min-h-20 items-center justify-center">
                            <ProfilePill />
                          </div>
                        </ComponentShowcase>
                      )}
                    </>
                  )}

                  {group.label === "Bible" && (
                    <>
                      {show("chapter-selector") && (
                        <ComponentShowcase id="chapter-selector" title="Chapter selector">
                          <CVSelector
                            variant="md"
                            items={Array.from({ length: 12 }, (_, index) => index + 1)}
                            selected={selectedChapter}
                            onSelect={setSelectedChapter}
                          />
                        </ComponentShowcase>
                      )}
                      {show("verse-block") && (
                        <ComponentShowcase id="verse-block" title="Verse block" className="md:col-span-2">
                          <VerseBlock
                            number={1}
                            text={MOCK_VERSES[0].text}
                            highlights={[]}
                          />
                        </ComponentShowcase>
                      )}
                      {show("chapter-block") && (
                        <ComponentShowcase id="chapter-block" title="Chapter block" className="md:col-span-2 xl:col-span-3">
                          <div className="max-h-96 overflow-y-auto">
                            <ChapterBlock
                              bookId={1}
                              chapterNumber={1}
                              verses={MOCK_VERSES}
                              isActive
                            />
                          </div>
                        </ComponentShowcase>
                      )}
                      {show("selection-toolbar") && (
                        <ComponentShowcase id="selection-toolbar" title="Selection toolbar">
                          <div className="flex justify-center">
                            <NoteSelectToolbar
                              activeColor="yellow"
                              bold
                              onHighlight={() => {}}
                              onToggleBold={() => {}}
                              onToggleUnderline={() => {}}
                              onToggleItalic={() => {}}
                            />
                          </div>
                        </ComponentShowcase>
                      )}
                      {show("add-note") && (
                        <ComponentShowcase id="add-note" title="Add note">
                          <div className="flex min-h-20 items-center justify-center">
                            <AddNoteBadge
                              title="Genesis Study"
                              subtitle="Updated today"
                              preview="The creation account opens by naming God as the source of all things."
                              onOpenNote={() => {}}
                            />
                          </div>
                        </ComponentShowcase>
                      )}
                    </>
                  )}

                  {group.label === "Notes" && (
                    <>
                      {show("note-blocks") && (
                        <ComponentShowcase id="note-blocks" title="Note blocks" className="md:col-span-2 xl:col-span-3">
                          <div className="mx-auto flex w-full max-w-180 flex-col">
                            <HeadingBlock variant="h1">In the Beginning</HeadingBlock>
                            <BodyTextBlock>
                              Opening verse establishes God as the author of creation.
                            </BodyTextBlock>
                            <ListItemBlock>Light is separated from darkness.</ListItemBlock>
                            <DividerBlock />
                            <VerseCard
                              fullWidth
                              reference="Genesis 1:1"
                              translation="KJV"
                              text="In the beginning God created the heaven and the earth."
                            />
                          </div>
                        </ComponentShowcase>
                      )}
                      {show("document-body") && (
                        <ComponentShowcase id="document-body" title="Document body" className="md:col-span-2 xl:col-span-3">
                          <div className="max-h-[560px] overflow-y-auto px-4 py-6 sm:px-8">
                            <div className="mx-auto flex w-full max-w-180 flex-col">
                              <div className="border-b border-border-gray-1 px-1 pb-2">
                                <input
                                  value="Genesis Study"
                                  readOnly
                                  aria-label="Document title"
                                  className="w-full bg-transparent text-[32px] font-semibold leading-10.5 tracking-tight text-text-primary outline-none"
                                />
                              </div>
                              <div className="mt-4 flex flex-col">
                                <HeadingBlock variant="h2">Creation</HeadingBlock>
                                <BodyTextBlock>
                                  God creates the heavens and the earth, then brings light into the world.
                                </BodyTextBlock>
                                <VerseCard
                                  fullWidth
                                  reference="Genesis 1:1"
                                  translation="KJV"
                                  text="In the beginning God created the heaven and the earth."
                                />
                              </div>
                            </div>
                          </div>
                        </ComponentShowcase>
                      )}
                    </>
                  )}

                  {group.label === "Resources" && (
                    <>
                      {show("resource-card") && (
                        <ComponentShowcase id="resource-card" title="Resource card">
                          <ResourceCard
                            abbr="BSB"
                            title="Berean Standard Bible"
                            subtitle="Public domain"
                            isSelected
                            isLocal
                            onSelect={() => {}}
                          />
                        </ComponentShowcase>
                      )}
                      {show("bible-version-menu") && (
                        <ComponentShowcase id="bible-version-menu" title="Bible version menu">
                          <BibleVersionMenu
                            selectedId={selectedVersion}
                            onSelect={setSelectedVersion}
                          />
                        </ComponentShowcase>
                      )}
                      {show("resource-library-tabs") && (
                        <ComponentShowcase id="resource-library-tabs" title="Resource library tabs" className="md:col-span-2">
                          <div className="overflow-x-auto">
                            <ResourcePanelToggleBar
                              value={resourceTab}
                              onChange={setResourceTab}
                            />
                          </div>
                        </ComponentShowcase>
                      )}
                      {show("reader-resources") && (
                        <ComponentShowcase id="reader-resources" title="Reader resource panel" className="md:col-span-2 xl:col-span-3">
                          <div className="relative flex h-[560px] min-w-0 overflow-hidden rounded-2xl border border-border-gray-1 bg-surface-1">
                            <div
                              data-resource-panel-scroll
                              className="absolute inset-0 flex flex-col overflow-x-hidden overflow-y-auto"
                            >
                              <div className="sticky top-0 z-10 flex shrink-0 items-center bg-surface-1 p-2">
                                <ResourcesPanelActions />
                              </div>
                              <ResourcesPanelContent />
                            </div>
                          </div>
                        </ComponentShowcase>
                      )}
                    </>
                  )}

                  {group.label === "Icons" && show("icons") && (
                    <ComponentShowcase id="icons" title={`Icon set · ${filteredIcons.length}`} className="md:col-span-2 xl:col-span-3">
                      <div className="mb-4 max-w-sm">
                        <Input
                          id="icon-filter"
                          icon={Search}
                          value={iconQuery}
                          onChange={(event) => setIconQuery(event.target.value)}
                          placeholder="Filter icons"
                        />
                      </div>
                      <div className="grid grid-cols-3 gap-2 sm:grid-cols-5 md:grid-cols-7 xl:grid-cols-9">
                        {filteredIcons.map(([name, IconComponent]) => (
                          <div
                            key={name}
                            className="flex min-w-0 flex-col items-center gap-2 rounded-lg border border-border-gray-1 bg-surface-1 p-3"
                          >
                            <Icon icon={IconComponent} size={18} color="muted" />
                            <span className="w-full truncate text-center text-[10px] text-text-muted">
                              {name}
                            </span>
                          </div>
                        ))}
                      </div>
                    </ComponentShowcase>
                  )}
                </div>
              </section>
            ))}
            {visibleGroups.length === 0 && (
              <p className="py-16 text-center text-sm text-text-muted">No components found.</p>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
