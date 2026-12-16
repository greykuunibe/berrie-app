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
  ProfileCard,
  ResourceCard,
  ToggleGroup,
  VerseCard,
} from "@components/primitives";
import { CVSelector, ChapterBlock, NoteSelectToolbar, VerseBlock } from "@components/bible";
import { ProfileIconButton, TopBar } from "@components/shell";
import { ResourcePanelToggleBar } from "@components/resources";
import { HeadingBlock, BodyTextBlock, ListItemBlock, DividerBlock } from "@components/notes";
import type { ResourceCategoryTab } from "@components/resources";
import { ComponentShowcase } from "./ComponentShowcase";
import * as IconSet from "@components/primitives/Icons/Icons";
import type { IconComponent } from "@components/primitives/Icons";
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
      { id: "menu", label: "Menu" },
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
    ],
  },
  {
    label: "Notes",
    items: [{ id: "note-blocks", label: "Note blocks" }],
  },
  {
    label: "Resources",
    items: [
      { id: "resource-card", label: "Resource card" },
      { id: "resource-tabs", label: "Resource tabs" },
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
  const [triggerOpen, setTriggerOpen] = useState(false);
  const [selectedChapter, setSelectedChapter] = useState<number | null>(3);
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
                            variant="toggle"
                            appearance="elevated"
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
                          <ButtonTrigger
                            open={triggerOpen}
                            onClick={() => setTriggerOpen((value) => !value)}
                          >
                            Genesis 1
                          </ButtonTrigger>
                        </ComponentShowcase>
                      )}
                      {show("number-button") && (
                        <ComponentShowcase id="number-button" title="Number button">
                          <div className="flex min-h-20 items-center justify-center">
                            <NumberButton value={3} active />
                          </div>
                        </ComponentShowcase>
                      )}
                      {show("feature-cover") && (
                        <ComponentShowcase id="feature-cover" title="Feature cover" className="md:col-span-2">
                          <div className="flex flex-wrap items-end justify-center gap-8">
                            <FeatureCover
                              type="bible"
                              size="sm"
                              title="Genesis"
                              preview="In the beginning God created the heavens and the earth."
                            />
                            <FeatureCover
                              type="note"
                              size="sm"
                              title="Study Notes"
                              subtitle="Updated today"
                              preview="The Lord is my shepherd; I shall not want."
                            />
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
                      {show("menu") && (
                        <ComponentShowcase id="menu" title="Menu">
                          <div className="flex justify-center">
                            <Menu>
                              <MenuItem icon={Bible} label="Open book" onClick={() => {}} />
                              <MenuItem icon={Favorite} label="Add to favorites" onClick={() => {}} />
                              <MenuDivider />
                              <MenuItem icon={Delete} label="Delete note" danger onClick={() => {}} />
                            </Menu>
                          </div>
                        </ComponentShowcase>
                      )}
                      {show("empty-state") && (
                        <ComponentShowcase id="empty-state" title="Empty state">
                          <div className="flex justify-center py-3">
                            <EmptyState icon={Notes} title="No notes yet" />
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
                              left={<span className="text-sm font-medium">Berrie</span>}
                              right={
                                <div className="flex items-center gap-2">
                                  <Button variant="primary" size="sm" icon={Search}>Search</Button>
                                  <ProfileIconButton open={false} initials="GK" />
                                </div>
                              }
                            />
                          </div>
                        </ComponentShowcase>
                      )}
                      {show("profile") && (
                        <ComponentShowcase id="profile" title="Profile">
                          <div className="flex flex-wrap items-center justify-center gap-5">
                            <ProfileIconButton open={false} initials="GK" />
                            <ProfileCard name="Grace K." onEdit={() => {}} />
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
                            title="Chapters"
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
                    </>
                  )}

                  {group.label === "Notes" && show("note-blocks") && (
                    <ComponentShowcase id="note-blocks" title="Note blocks" className="md:col-span-2 xl:col-span-3">
                      <div className="mx-auto flex w-full max-w-3xl flex-col gap-3 rounded-lg border border-border-gray-1 bg-surface-1 p-5">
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
                      {show("resource-tabs") && (
                        <ComponentShowcase id="resource-tabs" title="Resource tabs" className="md:col-span-2">
                          <div className="overflow-x-auto">
                            <ResourcePanelToggleBar
                              value={resourceTab}
                              onChange={setResourceTab}
                            />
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
