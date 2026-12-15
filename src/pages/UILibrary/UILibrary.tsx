import { useMemo, useState } from "react";
import {
  Button,
  Input,
  EmptyState,
  Loading,
  ButtonTrigger,
  ResourceCard,
  FeatureCover,
  ShaderBackground,
  OTPInput,
  ToggleGroup,
  Menu,
  MenuDivider,
  MenuItem,
  ContextMenu,
  NumberButton,
  ProfileCard,
  VerseCard,
} from "@components/primitives";
import {
  CVSelector,
  VerseBlock,
  ChapterBlock,
  TextSelectionToolbar,
  BibleSelectToolbar,
  NoteSelectToolbar,
  NoteInputToolbar,
  SendNoteToolbar,
  AddNoteBadge,
  ReaderBookSelectionMenu,
  type HighlightColor,
  type ReaderBookMenuView,
} from "@components/bible";
import { TopBar, ProfileIconButton } from "@components/shell";
import { SearchModal } from "@components/search";
import {
  BibleVersionMenu,
  ResourcePanelToggleBar,
  ResourcesPanelView,
  type ResourceCategoryTab,
} from "@components/resources";
import {
  NoteOutlinePane,
  NoteInspector,
  SidePane,
  HeadingBlock,
  BodyTextBlock,
  ListItemBlock,
  PageBlock,
  FileBlock,
  DividerBlock,
  TableBlock,
  SlashMenu,
} from "@components/notes";
import { Icon } from "@Icons";
import type { IconComponent } from "@Icons";
import * as IconSet from "@components/primitives/Icons/Icons";
import {
  Add,
  AddNote,
  Bible,
  Check,
  ChevronRight,
  Color,
  Commentary,
  Copy,
  CrossRef,
  Delete,
  Download,
  Edit,
  Favorite,
  Highlight,
  Mail,
  More,
  Notes,
  OpenPanel,
  Profile,
  Resources,
  Search,
  Settings,
  Share,
  SignOut,
  Storage,
  Sync,
} from "@Icons";
import { ComponentShowcase } from "./ComponentShowcase";
import type { NoteBlock, NoteMeta } from "@/types";

const ALL_ICONS = Object.entries(IconSet) as [string, IconComponent][];

const MOCK_VERSES = [
  { id: 1, number: 1, text: "In the beginning God created the heaven and the earth.", chapter_id: 1, translation_id: 1 },
  { id: 2, number: 2, text: "And the earth was without form, and void; and darkness was upon the face of the deep. And the Spirit of God moved upon the face of the waters.", chapter_id: 1, translation_id: 1 },
  { id: 3, number: 3, text: "And God said, Let there be light: and there was light.", chapter_id: 1, translation_id: 1 },
  { id: 4, number: 4, text: "And God saw the light, that it was good: and God divided the light from the darkness.", chapter_id: 1, translation_id: 1 },
  { id: 5, number: 5, text: "And God called the light Day, and the darkness he called Night. And the evening and the morning were the first day.", chapter_id: 1, translation_id: 1 },
];

const MOCK_NOTE_META: NoteMeta = {
  folderId: null,
  isStarred: true,
  backdrop: "white",
  font: "sans",
  width: "standard",
  tags: ["Genesis", "Creation"],
};

const MOCK_NOTE_BLOCKS: NoteBlock[] = [
  { id: "b1", note_id: "demo", type: "h1", content: { text: "In the Beginning" }, position: 0, created_at: "", updated_at: "" },
  { id: "b2", note_id: "demo", type: "text", content: { text: "Opening verse establishes God as the uncreated author of space, time, and matter." }, position: 1, created_at: "", updated_at: "" },
  { id: "b3", note_id: "demo", type: "h2", content: { text: "Light and Order" }, position: 2, created_at: "", updated_at: "" },
  { id: "b4", note_id: "demo", type: "h3", content: { text: "Parallel in John 1:1" }, position: 3, created_at: "", updated_at: "" },
  { id: "b5", note_id: "demo", type: "bible_verse", content: { reference: "Genesis 1:1", translation: "BSB", text: "In the beginning God created the heavens and the earth." }, position: 4, created_at: "", updated_at: "" },
];

interface NavSection {
  id: string;
  label: string;
  group: string;
}

const NAV_SECTIONS: NavSection[] = [
  { id: "button", label: "Button", group: "Primitives" },
  { id: "icon-button", label: "IconButton", group: "Primitives" },
  { id: "toggle-group", label: "Button Toggle Group", group: "Primitives" },
  { id: "button-trigger", label: "ButtonTrigger", group: "Primitives" },
  { id: "number-button", label: "NumberButton", group: "Primitives" },
  { id: "feature-cover", label: "FeatureCover", group: "Primitives" },
  { id: "input", label: "Input & OTPInput", group: "Primitives" },
  { id: "empty-state", label: "Empty State & Loading", group: "Primitives" },
  { id: "profile-components", label: "Profile Icon & Card", group: "Shell & Navigation" },
  { id: "topbar", label: "Topbar", group: "Shell & Navigation" },
  { id: "menu", label: "NavItem & Menu", group: "Shell & Navigation" },
  { id: "search-modal", label: "SearchModal", group: "Shell & Navigation" },
  { id: "cv-selector", label: "CVSelectCard", group: "Bible Reader" },
  { id: "reader-book-menu", label: "ReaderBookSelectionMenu", group: "Bible Reader" },
  { id: "verse-card", label: "Verse Card", group: "Bible Reader" },
  { id: "text-selection-toolbar", label: "TextSelectionToolbar", group: "Bible Reader" },
  { id: "add-note", label: "AddNote", group: "Bible Reader" },
  { id: "verse-block", label: "VerseBlock", group: "Bible Reader" },
  { id: "chapter-block", label: "ChapterBlock", group: "Bible Reader" },
  { id: "resource-card", label: "Resource Card & Version Menu", group: "Resources" },
  { id: "resource-toggle-bar", label: "Resource Panel Toggle Bar", group: "Resources" },
  { id: "resources-panel", label: "Resources Panel", group: "Resources" },
  { id: "side-pane", label: "SidePane", group: "Notes" },
  { id: "note-blocks", label: "Note Blocks & Body", group: "Notes" },
  { id: "shader", label: "ShaderBackground", group: "Visuals" },
  { id: "icons", label: "Icons", group: "Visuals" },
];

const NAV_GROUPS = Array.from(new Set(NAV_SECTIONS.map((s) => s.group)));

export function UILibrary() {
  const [filter, setFilter] = useState("");
  const [iconQuery, setIconQuery] = useState("");
  const [otp, setOtp] = useState<string[]>(Array(6).fill(""));
  const [menuOpen, setMenuOpen] = useState(false);
  const [triggerOpen, setTriggerOpen] = useState(false);
  const [toggleValue, setToggleValue] = useState("bible");
  const [iconToggleValue, setIconToggleValue] = useState("bible");
  const [cvSelected, setCvSelected] = useState<number | null>(3);
  const [numActive, setNumActive] = useState<number>(2);
  const [tableHover, setTableHover] = useState<{ r: number; c: number }>({ r: 2, c: 3 });
  const [profileOpen, setProfileOpen] = useState(false);
  const [resourceTab, setResourceTab] = useState<ResourceCategoryTab>("all");
  const [resourcesEmpty, setResourcesEmpty] = useState(false);
  const [selectedVersion, setSelectedVersion] = useState<string | number>("bsb");
  const [verseTranslation, setVerseTranslation] = useState<"KJV" | "BSB" | "WEB">("KJV");
  const [hlColor, setHlColor] = useState<HighlightColor | null>("yellow");
  const [noteBold, setNoteBold] = useState(true);
  const [noteUnderline, setNoteUnderline] = useState(false);
  const [noteItalic, setNoteItalic] = useState(false);
  const [bookMenuKey, setBookMenuKey] = useState<ReaderBookMenuView>("books");
  const [chapterVariant, setChapterVariant] = useState<
    "default" | "interactions" | "context" | "loading" | "empty"
  >("default");
  const [inspectorMeta, setInspectorMeta] = useState<NoteMeta>(MOCK_NOTE_META);
  const [activeOutlineId, setActiveOutlineId] = useState<string | null>("b1");
  const [slashIndex, setSlashIndex] = useState(0);

  const visibleSections = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!q) return NAV_SECTIONS;
    return NAV_SECTIONS.filter(
      (s) =>
        s.label.toLowerCase().includes(q) || s.group.toLowerCase().includes(q),
    );
  }, [filter]);

  const visibleIds = useMemo(
    () => new Set(visibleSections.map((s) => s.id)),
    [visibleSections],
  );

  const filteredIcons = useMemo(() => {
    const q = iconQuery.trim().toLowerCase();
    if (!q) return ALL_ICONS;
    return ALL_ICONS.filter(([name]) => name.toLowerCase().includes(q));
  }, [iconQuery]);

  const show = (id: string) => !filter.trim() || visibleIds.has(id);

  function scrollToSection(id: string) {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  return (
    <div className="flex flex-col h-screen bg-surface-0 text-text-primary overflow-hidden">
      {/* Sticky Header */}
      <header className="flex items-center justify-between gap-4 h-15 px-6 border-b border-border-gray-1 bg-surface-1 shrink-0 z-20">
        <div className="flex items-center gap-3 min-w-0">
          <span className="text-lg font-semibold tracking-tight text-text-primary">
            Berrie UI Library
          </span>
          <span className="text-xs font-medium px-2.5 py-0.5 rounded-full bg-surface-2 text-text-muted">
            {NAV_SECTIONS.length} sections
          </span>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 h-9 w-64 px-3 rounded-full bg-surface-0 border border-border-gray-1 focus-within:border-border-brand transition-colors">
            <Icon icon={Search} size={14} color="muted" />
            <input
              type="text"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder="Filter components..."
              className="flex-1 min-w-0 bg-transparent text-sm text-text-primary placeholder:text-text-muted outline-none"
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

      {/* Body: Left Section Nav + Main Showcase Canvas */}
      <div className="flex flex-1 min-h-0 overflow-hidden">
        {/* Left Navigation Sidebar */}
        <aside className="hidden lg:flex flex-col gap-5 w-60 shrink-0 h-full overflow-y-auto px-3 py-5 border-r border-border-gray-1 bg-surface-0">
          {NAV_GROUPS.map((group) => {
            const groupItems = visibleSections.filter((s) => s.group === group);
            if (!groupItems.length) return null;
            return (
              <div key={group} className="flex flex-col gap-1">
                <span className="px-2.5 pb-1 text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                  {group}
                </span>
                {groupItems.map((sec) => (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() => scrollToSection(sec.id)}
                    className="flex items-center w-full px-2.5 py-1.5 rounded-lg text-sm text-text-primary hover:bg-surface-2 transition-colors text-left cursor-pointer truncate"
                  >
                    {sec.label}
                  </button>
                ))}
              </div>
            );
          })}
        </aside>

        {/* Scrollable Showcase Column */}
        <main className="flex-1 min-w-0 h-full overflow-y-auto px-4 sm:px-8 py-8">
          <div className="flex flex-col gap-8 max-w-4xl mx-auto pb-24">
            {/* ── 1. BUTTON ───────────────────────────────────────────────── */}
            {show("button") && (
              <ComponentShowcase
                id="button"
                title="Button"
                description="Brand, Primary, Secondary, Ghost — with icons, text-only, and async action state"
              >
                <div className="flex flex-wrap items-center justify-center gap-3">
                  <Button icon={Resources} variant="brand">Brand</Button>
                  <Button icon={Resources} variant="primary">Primary</Button>
                  <Button icon={Resources} variant="secondary">Secondary</Button>
                  <Button icon={Notes} variant="ghost">Ghost</Button>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-3">
                  <Button variant="brand" onAction={() => new Promise((r) => setTimeout(r, 700))}>
                    Click for Async State
                  </Button>
                  <Button variant="primary" size="sm" icon={Add}>New Note</Button>
                  <Button variant="secondary" size="sm" isDisabled>Disabled</Button>
                </div>
              </ComponentShowcase>
            )}

            {/* ── 2. ICON BUTTON ──────────────────────────────────────────── */}
            {show("icon-button") && (
              <ComponentShowcase
                id="icon-button"
                title="IconButton"
                description="40×40 circular icon buttons — Brand, Primary, Secondary, Ghost"
              >
                <div className="flex flex-wrap items-center justify-center gap-4">
                  <div className="flex flex-col items-center gap-1.5">
                    <Button variant="brand" size="md" icon={Add} iconButton iconSize={16} aria-label="Brand icon button" />
                    <span className="text-xs text-text-muted">Brand</span>
                  </div>
                  <div className="flex flex-col items-center gap-1.5">
                    <Button variant="primary" size="md" icon={Search} iconButton iconSize={16} iconColor="muted" aria-label="Primary icon button" />
                    <span className="text-xs text-text-muted">Primary</span>
                  </div>
                  <div className="flex flex-col items-center gap-1.5">
                    <Button variant="secondary" size="md" icon={Settings} iconButton iconSize={16} iconColor="muted" aria-label="Secondary icon button" />
                    <span className="text-xs text-text-muted">Secondary</span>
                  </div>
                  <div className="flex flex-col items-center gap-1.5">
                    <Button variant="ghost" size="md" icon={More} iconButton iconSize={16} iconColor="muted" aria-label="Ghost icon button" />
                    <span className="text-xs text-text-muted">Ghost</span>
                  </div>
                </div>
              </ComponentShowcase>
            )}

            {/* ── 3. BUTTON TOGGLE GROUP ──────────────────────────────────── */}
            {show("toggle-group") && (
              <ComponentShowcase
                id="toggle-group"
                title="Button Toggle Group"
                description="Flat, Elevated, ElevatedIconGroup, and Default segmented track"
                canvasBg="surface-0"
              >
                <div className="flex flex-col items-center gap-5 w-full">
                  <div className="flex flex-col items-center gap-1.5">
                    <span className="text-xs text-text-muted">Flat</span>
                    <ToggleGroup
                      variant="toggle"
                      appearance="flat"
                      value={toggleValue}
                      onChange={setToggleValue}
                      options={[
                        { icon: Bible, label: "Bible", value: "bible" },
                        { icon: Notes, label: "Notes", value: "notes" },
                      ]}
                    />
                  </div>
                  <div className="flex flex-col items-center gap-1.5">
                    <span className="text-xs text-text-muted">Elevated</span>
                    <ToggleGroup
                      variant="toggle"
                      appearance="elevated"
                      value={toggleValue}
                      onChange={setToggleValue}
                      options={[
                        { icon: Bible, label: "Bible", value: "bible" },
                        { icon: Notes, label: "Notes", value: "notes" },
                        { icon: Resources, label: "Resources", value: "resources" },
                      ]}
                    />
                  </div>
                  <div className="flex flex-col items-center gap-1.5">
                    <span className="text-xs text-text-muted">ElevatedIconGroup</span>
                    <ToggleGroup
                      variant="toggle"
                      appearance="elevated"
                      iconOnly
                      value={iconToggleValue}
                      onChange={setIconToggleValue}
                      options={[
                        { icon: Bible, value: "bible" },
                        { icon: Notes, value: "notes" },
                        { icon: Settings, value: "settings" },
                      ]}
                    />
                  </div>
                  <div className="flex flex-col items-center gap-1.5">
                    <span className="text-xs text-text-muted">Default Track</span>
                    <ToggleGroup
                      variant="toggle"
                      value={toggleValue}
                      onChange={setToggleValue}
                      options={[
                        { label: "Insert", value: "bible" },
                        { label: "Format", value: "notes" },
                        { label: "References", value: "resources" },
                      ]}
                    />
                  </div>
                </div>
              </ComponentShowcase>
            )}

            {/* ── 4. BUTTON TRIGGER ───────────────────────────────────────── */}
            {show("button-trigger") && (
              <ComponentShowcase
                id="button-trigger"
                title="ButtonTrigger"
                description="Dropdown triggers in closed, open, and interactive states"
              >
                <div className="flex flex-wrap items-center justify-center gap-4">
                  <ButtonTrigger open={false} onClick={() => {}}>Genesis 1</ButtonTrigger>
                  <ButtonTrigger open={true} onClick={() => {}}>Genesis 1</ButtonTrigger>
                  <ButtonTrigger
                    open={triggerOpen}
                    onClick={() => setTriggerOpen((v) => !v)}
                    width={120}
                  >
                    KJV
                  </ButtonTrigger>
                </div>
              </ComponentShowcase>
            )}

            {/* ── 5. NUMBER BUTTON ────────────────────────────────────────── */}
            {show("number-button") && (
              <ComponentShowcase
                id="number-button"
                title="NumberButton"
                description="Small Default/Active (40×40), Large Default/Active (70×70), Empty tile, and 6×4 table picker"
              >
                <div className="flex flex-wrap items-end justify-center gap-6">
                  <div className="flex flex-col items-center gap-2">
                    <NumberButton value={1} size="sm" active={numActive === 1} onClick={() => setNumActive(1)} />
                    <span className="text-xs text-text-muted">Small Default</span>
                  </div>
                  <div className="flex flex-col items-center gap-2">
                    <NumberButton value={2} size="sm" active={numActive === 2} onClick={() => setNumActive(2)} />
                    <span className="text-xs text-text-muted">Small Active</span>
                  </div>
                  <div className="flex flex-col items-center gap-2">
                    <NumberButton value={12} size="lg" active={numActive === 12} onClick={() => setNumActive(12)} />
                    <span className="text-xs text-text-muted">Large Default</span>
                  </div>
                  <div className="flex flex-col items-center gap-2">
                    <NumberButton value={24} size="lg" active={numActive === 24 || numActive === 2} onClick={() => setNumActive(24)} />
                    <span className="text-xs text-text-muted">Large Active</span>
                  </div>
                  <div className="flex flex-col items-center gap-2">
                    <NumberButton empty aria-label="Empty tile" />
                    <span className="text-xs text-text-muted">Empty</span>
                  </div>
                </div>

                {/* 6×4 Empty tile table grid */}
                <div className="flex flex-col items-center gap-2 pt-2">
                  <span className="text-xs text-text-muted">
                    Insert Table Grid ({tableHover.r} × {tableHover.c})
                  </span>
                  <div className="grid grid-cols-6 gap-2">
                    {Array.from({ length: 24 }, (_, idx) => {
                      const r = Math.floor(idx / 6) + 1;
                      const c = (idx % 6) + 1;
                      const highlighted = r <= tableHover.r && c <= tableHover.c;
                      return (
                        <NumberButton
                          key={idx}
                          empty
                          active={highlighted}
                          aria-label={`${r} by ${c} table`}
                          onMouseEnter={() => setTableHover({ r, c })}
                          onClick={() => setTableHover({ r, c })}
                        />
                      );
                    })}
                  </div>
                </div>
              </ComponentShowcase>
            )}

            {/* ── 6. FEATURE COVER ────────────────────────────────────────── */}
            {show("feature-cover") && (
              <ComponentShowcase
                id="feature-cover"
                title="FeatureCover — Bible & Note"
                description="BibleBookCover and NotePageCover (xxs, xs, sm, md, lg)"
                canvasBg="surface-0"
              >
                <div className="flex flex-col gap-6 w-full">
                  <div className="flex flex-wrap items-end justify-center gap-5">
                    <FeatureCover type="bible" size="xxs" title="Gen" />
                    <FeatureCover type="bible" size="xs" title="Gen" />
                    <FeatureCover type="bible" size="sm" title="Genesis" />
                    <FeatureCover type="bible" size="md" title="Psalms" />
                    <FeatureCover type="bible" size="lg" title="Genesis" />
                  </div>
                  <div className="w-full h-px bg-border-gray-1" />
                  <div className="flex flex-wrap items-end justify-center gap-5">
                    <FeatureCover type="note" size="xxs" title="Mini" subtitle="Updated 2 days ago" preview="The Lord is my shepherd; I shall not want." />
                    <FeatureCover type="note" size="xs" title="Mini" subtitle="Updated 2 days ago" preview="The Lord is my shepherd; I shall not want." />
                    <FeatureCover type="note" size="sm" title="Quick Note" subtitle="Updated 2 days ago" preview="The Lord is my shepherd; I shall not want." />
                    <FeatureCover type="note" size="md" title="Study Notes" subtitle="Updated today" preview="The Lord is my shepherd; I shall not want." />
                    <FeatureCover type="note" size="lg" title="Deep Study Notes" subtitle="Updated 3 days ago" preview="The Lord is my shepherd; I shall not want." />
                  </div>
                </div>
              </ComponentShowcase>
            )}

            {/* ── 7. INPUT & OTP INPUT ────────────────────────────────────── */}
            {show("input") && (
              <ComponentShowcase
                id="input"
                title="Input & OTPInput"
                description="Text inputs (default, error, disabled) and 6-digit verification code input"
              >
                <div className="flex w-full max-w-sm flex-col gap-4">
                  <Input id="input-default" label="Email" placeholder="you@example.com" />
                  <Input id="input-error" label="Email" placeholder="you@example.com" error="Please enter a valid email address" />
                  <Input id="input-disabled" label="Disabled" placeholder="Read-only field" disabled />
                </div>
                <div className="flex flex-col items-center gap-4 pt-2">
                  <OTPInput value={otp} onChange={setOtp} />
                  <OTPInput value={otp} onChange={setOtp} error />
                </div>
              </ComponentShowcase>
            )}

            {/* ── 8. EMPTY STATE & LOADING ────────────────────────────────── */}
            {show("empty-state") && (
              <ComponentShowcase
                id="empty-state"
                title="EmptyState & Loading"
                description="80×80 icon, primary title, muted description, optional Brand CTA, and Loading indicator"
              >
                <div className="flex flex-wrap items-center justify-center gap-10">
                  <EmptyState
                    icon={Bible}
                    title="No Resources here"
                    description="Add a commentary or lexicon to view study notes alongside scripture."
                  />
                  <EmptyState
                    icon={Notes}
                    title="No Notes here"
                    description="Create your first note to begin capturing verses and outlines."
                    action={{ label: "New Note", onClick: () => {} }}
                  />
                </div>
                <div className="pt-2">
                  <Loading />
                </div>
              </ComponentShowcase>
            )}

            {/* ── 9. PROFILE ICON & PROFILE CARD ──────────────────────────── */}
            {show("profile-components") && (
              <ComponentShowcase
                id="profile-components"
                title="Profile Icon & Profile Card"
                description="ProfileIconButton (Closed, Open, Interactive) and 150×150 brand ProfileCard with corner edit button"
                canvasBg="surface-0"
              >
                <div className="flex flex-wrap items-center justify-center gap-8">
                  <div className="flex flex-col items-center gap-2">
                    <ProfileIconButton open={false} initials="GK" />
                    <span className="text-xs text-text-muted">ProfileMenuClose</span>
                  </div>
                  <div className="flex flex-col items-center gap-2">
                    <ProfileIconButton open={true} initials="GK" />
                    <span className="text-xs text-text-muted">ProfileMenuOpen</span>
                  </div>
                  <div className="flex flex-col items-center gap-2">
                    <ProfileIconButton
                      open={profileOpen}
                      onClick={() => setProfileOpen((v) => !v)}
                    />
                    <span className="text-xs text-text-muted">Interactive</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-10 pt-2">
                  <ProfileCard onEdit={() => {}} />
                  <ProfileCard name="Grace K." onEdit={() => {}} />
                </div>
              </ComponentShowcase>
            )}

            {/* ── 10. TOPBAR ──────────────────────────────────────────────── */}
            {show("topbar") && (
              <ComponentShowcase
                id="topbar"
                title="Topbar"
                description="Default, Reader, and Note topbar compositions"
                flush
                canvasBg="surface-0"
              >
                <div className="flex flex-col divide-y divide-border-gray-1 w-full">
                  <div className="p-2">
                    <TopBar
                      left={
                        <div className="flex items-center gap-3">
                          <span className="text-lg font-medium text-text-primary pl-2">Berrie</span>
                          <ToggleGroup
                            variant="toggle"
                            appearance="flat"
                            value={toggleValue}
                            onChange={setToggleValue}
                            options={[
                              { icon: Bible, label: "Bible", value: "bible" },
                              { icon: Notes, label: "Notes", value: "notes" },
                            ]}
                          />
                        </div>
                      }
                      right={
                        <div className="flex items-center gap-2">
                          <Button variant="primary" size="md" icon={Search} iconColor="muted">Search</Button>
                          <Button variant="primary" size="md" icon={Resources} iconColor="muted">Resources</Button>
                          <ProfileIconButton open={false} initials="GK" />
                        </div>
                      }
                    />
                  </div>
                  <div className="p-2">
                    <TopBar
                      left={
                        <div className="flex items-center gap-2">
                          <span className="text-lg font-medium text-text-primary pl-2">Berrie</span>
                          <ButtonTrigger open={false} onClick={() => {}}>Genesis 1</ButtonTrigger>
                        </div>
                      }
                      center={
                        <span className="text-sm font-medium text-text-primary">
                          Creation &amp; Covenant Study
                        </span>
                      }
                      right={
                        <div className="flex items-center gap-2">
                          <Button variant="brand" size="sm" icon={Add}>New</Button>
                          <ProfileIconButton open={false} initials="GK" />
                        </div>
                      }
                    />
                  </div>
                </div>
              </ComponentShowcase>
            )}

            {/* ── 11. NAV ITEM & MENU ─────────────────────────────────────── */}
            {show("menu") && (
              <ComponentShowcase
                id="menu"
                title="NavItem (MenuItem) & Menu"
                description="NavItem variants (Ghost, Primary, Hovered, Brand) and Menus (Default, Context Menu, Sub Menu 150px, Account Menu, Slash Menu)"
                canvasBg="surface-0"
              >
                {/* Standalone NavItem variants */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 w-full max-w-3xl">
                  <div className="flex flex-col gap-1">
                    <span className="text-xs text-text-muted px-1">Ghost</span>
                    <MenuItem icon={Bible} label="Genesis" rightIcon={ChevronRight} variant="ghost" />
                  </div>
                  <div className="flex flex-col gap-1">
                    <span className="text-xs text-text-muted px-1">Primary</span>
                    <MenuItem icon={Notes} label="Study Note" rightIcon={More} variant="primary" />
                  </div>
                  <div className="flex flex-col gap-1">
                    <span className="text-xs text-text-muted px-1">Hovered</span>
                    <MenuItem icon={Resources} label="Resources" rightIcon={ChevronRight} variant="hovered" />
                  </div>
                  <div className="flex flex-col gap-1">
                    <span className="text-xs text-text-muted px-1">Brand</span>
                    <MenuItem icon={Check} label="Selected" rightIcon={ChevronRight} variant="brand" />
                  </div>
                </div>

                {/* All 5 Menu compositions */}
                <div className="flex flex-wrap items-start justify-center gap-5 w-full pt-2">
                  <div className="flex flex-col items-center gap-1.5">
                    <span className="text-xs text-text-muted">Default (200px)</span>
                    <Menu>
                      <MenuItem icon={Bible} label="Open book" rightIcon={More} onClick={() => {}} />
                      <MenuItem icon={Search} label="Search" rightIcon={More} onClick={() => {}} />
                      <MenuItem icon={Settings} label="Settings" selected onClick={() => {}} />
                      <MenuItem icon={Edit} label="Disabled" disabled onClick={() => {}} />
                    </Menu>
                  </div>

                  <div className="flex flex-col items-center gap-1.5">
                    <span className="text-xs text-text-muted">Context Menu</span>
                    <Menu>
                      <MenuItem icon={Commentary} label="Commentary" onClick={() => {}} />
                      <MenuItem icon={Share} label="Share" onClick={() => {}} />
                      <MenuItem icon={Highlight} label="Highlight" rightIcon={ChevronRight} onClick={() => {}} />
                      <MenuItem icon={CrossRef} label="Cross Ref" onClick={() => {}} />
                      <MenuItem icon={AddNote} label="Add Note" rightIcon={ChevronRight} onClick={() => {}} />
                      <MenuDivider />
                      <MenuItem icon={Delete} label="Delete" danger onClick={() => {}} />
                    </Menu>
                  </div>

                  <div className="flex flex-col items-center gap-1.5">
                    <span className="text-xs text-text-muted">Sub Menu (150px)</span>
                    <Menu size="sm">
                      <MenuItem label="Revert to cloud" onClick={() => {}} />
                      <MenuItem label="More info" onClick={() => {}} />
                      <MenuDivider />
                      <MenuItem label="Remove" danger onClick={() => {}} />
                    </Menu>
                  </div>

                  <div className="flex flex-col items-center gap-1.5">
                    <span className="text-xs text-text-muted">Account Menu</span>
                    <Menu>
                      <MenuItem icon={Profile} label="Profile" onClick={() => {}} />
                      <MenuItem icon={Storage} label="Storage" onClick={() => {}} />
                      <MenuItem icon={Download} label="Downloads" onClick={() => {}} />
                      <MenuItem icon={Sync} label="Sync" onClick={() => {}} />
                      <MenuItem icon={Mail} label="Support" onClick={() => {}} />
                      <MenuItem icon={Bible} label="Bible" onClick={() => {}} />
                      <MenuDivider />
                      <MenuItem icon={SignOut} label="Sign out" danger onClick={() => {}} />
                    </Menu>
                  </div>

                  <div className="flex flex-col items-center gap-1.5">
                    <span className="text-xs text-text-muted">Interactive Trigger</span>
                    <div className="relative">
                      <ButtonTrigger open={menuOpen} onClick={() => setMenuOpen((v) => !v)}>
                        Testament
                      </ButtonTrigger>
                      {menuOpen && (
                        <>
                          <div className="fixed inset-0 z-40" onClick={() => setMenuOpen(false)} />
                          <div className="absolute left-0 top-[calc(100%+4px)] z-50">
                            <Menu>
                              <MenuItem label="Old Testament" selected onClick={() => setMenuOpen(false)} />
                              <MenuItem label="New Testament" onClick={() => setMenuOpen(false)} />
                            </Menu>
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {/* Interactive Right-Click ContextMenu on Feature Cards */}
                <div className="flex flex-col items-center gap-3 w-full pt-4 border-t border-border-gray-1">
                  <span className="text-xs text-text-muted">
                    Right-click either FeatureCover below to test ContextMenu
                  </span>
                  <div className="flex flex-wrap items-end justify-center gap-6">
                    <ContextMenu
                      menu={(close) => (
                        <>
                          <MenuItem icon={Download} label="Export Markdown" onClick={close} />
                          <MenuItem icon={Color} label="Color" onClick={close} />
                          <MenuItem icon={Favorite} label="Add to favorites" onClick={close} />
                          <MenuItem icon={Copy} label="Duplicate" onClick={close} />
                          <MenuItem icon={Edit} label="Rename" onClick={close} />
                          <MenuDivider />
                          <MenuItem icon={Delete} label="Delete note" danger onClick={close} />
                        </>
                      )}
                    >
                      <FeatureCover
                        type="note"
                        size="sm"
                        title="The Good Shepherd"
                        subtitle="Updated 2 days ago"
                        preview="The Lord is my shepherd; I shall not want."
                      />
                    </ContextMenu>

                    <ContextMenu
                      menu={(close) => (
                        <>
                          <MenuItem icon={OpenPanel} label="Open book" onClick={close} />
                          <MenuItem icon={Color} label="Color" onClick={close} />
                          <MenuItem icon={Favorite} label="Add to favorites" onClick={close} />
                          <MenuItem icon={AddNote} label="Create study note" onClick={close} />
                          <MenuDivider />
                          <MenuItem icon={Copy} label="Copy book title" onClick={close} />
                        </>
                      )}
                    >
                      <FeatureCover
                        type="bible"
                        size="sm"
                        title="Genesis"
                      />
                    </ContextMenu>
                  </div>
                </div>
              </ComponentShowcase>
            )}

            {/* ── 12. SEARCH MODAL ────────────────────────────────────────── */}
            {show("search-modal") && (
              <ComponentShowcase
                id="search-modal"
                title="SearchModal"
                description="622px search dialog with pill input, Bible/Notes/Resources categories, and OpenPanel action rows"
                canvasBg="surface-0"
              >
                <SearchModal />
              </ComponentShowcase>
            )}

            {/* ── 13. CV SELECTOR ─────────────────────────────────────────── */}
            {show("cv-selector") && (
              <ComponentShowcase
                id="cv-selector"
                title="CVSelectCard (CVSelector)"
                description="Large, Large - Plain, Small, Small - Plain, and Collapsible trigger"
                canvasBg="surface-0"
              >
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 w-full">
                  <div className="flex flex-col gap-2">
                    <span className="text-xs text-text-muted">Large</span>
                    <CVSelector
                      title="Chapters"
                      variant="lg"
                      items={Array.from({ length: 12 }, (_, i) => i + 1)}
                      selected={cvSelected}
                      onSelect={setCvSelected}
                    />
                  </div>
                  <div className="flex flex-col gap-2">
                    <span className="text-xs text-text-muted">Large — Plain</span>
                    <CVSelector
                      variant="lg"
                      plain
                      items={Array.from({ length: 12 }, (_, i) => i + 1)}
                      selected={cvSelected}
                      onSelect={setCvSelected}
                    />
                  </div>
                  <div className="flex flex-col gap-2">
                    <span className="text-xs text-text-muted">Small</span>
                    <CVSelector
                      title="Chapters"
                      variant="md"
                      items={Array.from({ length: 24 }, (_, i) => i + 1)}
                      selected={cvSelected}
                      onSelect={setCvSelected}
                    />
                  </div>
                  <div className="flex flex-col gap-2">
                    <span className="text-xs text-text-muted">Small — Plain</span>
                    <CVSelector
                      variant="md"
                      plain
                      items={Array.from({ length: 24 }, (_, i) => i + 1)}
                      selected={cvSelected}
                      onSelect={setCvSelected}
                    />
                  </div>
                </div>
                <div className="pt-2">
                  <CVSelector
                    title="Jump to Chapter"
                    variant="md"
                    items={Array.from({ length: 50 }, (_, i) => i + 1)}
                    pageSize={24}
                    selected={cvSelected}
                    onSelect={setCvSelected}
                    collapsible
                    defaultCollapsed
                  />
                </div>
              </ComponentShowcase>
            )}

            {/* ── 14. READER BOOK SELECTION MENU ──────────────────────────── */}
            {show("reader-book-menu") && (
              <ComponentShowcase
                id="reader-book-menu"
                title="ReaderBookSelectionMenu"
                description="Interactive 3-stage selector: BooksMenu (5-col covers), ChaptersMenu, and VersesMenu"
                canvasBg="surface-0"
              >
                <ToggleGroup
                  variant="toggle"
                  appearance="elevated"
                  value={bookMenuKey}
                  onChange={(v) => setBookMenuKey(v as ReaderBookMenuView)}
                  options={[
                    { label: "BooksMenu", value: "books" },
                    { label: "ChaptersMenu", value: "chapters" },
                    { label: "VersesMenu", value: "verses" },
                  ]}
                />
                <ReaderBookSelectionMenu key={bookMenuKey} initialView={bookMenuKey} />
              </ComponentShowcase>
            )}

            {/* ── 15. VERSE CARD ──────────────────────────────────────────── */}
            {show("verse-card") && (
              <ComponentShowcase
                id="verse-card"
                title="Verse Card"
                description="300px scripture card with underlined reference link, translation pill, and muted verse text"
                canvasBg="surface-0"
              >
                <div className="flex flex-wrap items-stretch justify-center gap-5">
                  <VerseCard
                    reference="Genesis 1:1"
                    translation={verseTranslation}
                    text="In the beginning God created the heaven and the earth."
                    onTranslationClick={() =>
                      setVerseTranslation((t) =>
                        t === "KJV" ? "BSB" : t === "BSB" ? "WEB" : "KJV",
                      )
                    }
                  />
                  <VerseCard
                    reference="John 1:1–3"
                    translation="BSB"
                    text="In the beginning was the Word, and the Word was with God, and the Word was God. He was with God in the beginning."
                  />
                </div>
              </ComponentShowcase>
            )}

            {/* ── 16. TEXT SELECTION TOOLBAR ──────────────────────────────── */}
            {show("text-selection-toolbar") && (
              <ComponentShowcase
                id="text-selection-toolbar"
                title="TextSelectionToolbar"
                description="All 4 Figma pill variants (BibleSelect, NoteSelect, InputBox, Send Note) plus the stacked reader card"
                canvasBg="surface-0"
              >
                <div className="flex flex-col items-center gap-6 w-full">
                  <div className="flex flex-col items-center gap-1.5">
                    <span className="text-xs text-text-muted">BibleSelect</span>
                    <BibleSelectToolbar activeColor={hlColor} onHighlight={setHlColor} />
                  </div>
                  <div className="flex flex-col items-center gap-1.5">
                    <span className="text-xs text-text-muted">NoteSelect</span>
                    <NoteSelectToolbar
                      activeColor={hlColor}
                      bold={noteBold}
                      underline={noteUnderline}
                      italic={noteItalic}
                      onHighlight={setHlColor}
                      onToggleBold={() => setNoteBold((v) => !v)}
                      onToggleUnderline={() => setNoteUnderline((v) => !v)}
                      onToggleItalic={() => setNoteItalic((v) => !v)}
                    />
                  </div>
                  <div className="flex flex-col items-center gap-1.5">
                    <span className="text-xs text-text-muted">InputBox</span>
                    <NoteInputToolbar />
                  </div>
                  <div className="flex flex-wrap items-start justify-center gap-8 pt-2">
                    <div className="flex flex-col items-center gap-1.5">
                      <span className="text-xs text-text-muted">Send Note</span>
                      <SendNoteToolbar />
                    </div>
                    <div className="flex flex-col items-center gap-1.5">
                      <span className="text-xs text-text-muted">Reader Popover Card</span>
                      <TextSelectionToolbar
                        activeColor={hlColor}
                        onHighlight={setHlColor}
                        onSaveNote={() => {}}
                        onClose={() => {}}
                      />
                    </div>
                  </div>
                </div>
              </ComponentShowcase>
            )}

            {/* ── 17. ADD NOTE ────────────────────────────────────────────── */}
            {show("add-note") && (
              <ComponentShowcase
                id="add-note"
                title="AddNote"
                description="AddNoteClosed (20×20 Brand badge) and AddNoteOpen (with floating NotePageCover Medium preview)"
                canvasBg="surface-0"
              >
                <div className="flex flex-wrap items-end justify-center gap-12 pt-72 pb-4 w-full">
                  <div className="flex flex-col items-center gap-2">
                    <AddNoteBadge open={false} />
                    <span className="text-xs text-text-muted">AddNoteClosed</span>
                  </div>
                  <div className="flex flex-col items-center gap-2">
                    <AddNoteBadge
                      open={true}
                      title="Creation Reflections"
                      subtitle="Updated today"
                      preview="God's creation is orderly and good, inviting us to reflect on his care."
                    />
                    <span className="text-xs text-text-muted">AddNoteOpen</span>
                  </div>
                  <div className="flex flex-col items-center gap-2">
                    <AddNoteBadge
                      title="Click badge to toggle"
                      subtitle="Interactive preview"
                      preview="This note preview includes a short excerpt from the saved reflection."
                    />
                    <span className="text-xs text-text-muted">Interactive</span>
                  </div>
                </div>
              </ComponentShowcase>
            )}

            {/* ── 18. VERSE BLOCK ─────────────────────────────────────────── */}
            {show("verse-block") && (
              <ComponentShowcase
                id="verse-block"
                title="VerseBlock"
                description="Default, AddNoteBox, hasNote, and hasHighlight states"
              >
                <div className="flex flex-col gap-6 w-full max-w-2xl">
                  <div className="flex flex-col gap-1">
                    <span className="text-xs text-text-muted">Default</span>
                    <VerseBlock
                      number={1}
                      text="In the beginning God created the heaven and the earth."
                      highlights={[]}
                    />
                  </div>

                  <div className="flex flex-col gap-2">
                    <span className="text-xs text-text-muted">AddNoteBox</span>
                    <NoteInputToolbar placeholder="Add a note on verse 2..." />
                    <VerseBlock
                      number={2}
                      text="And the earth was without form, and void; and darkness was upon the face of the deep."
                      highlights={[{ start: 4, end: 41, color: "blue" }]}
                    />
                  </div>

                  <div className="flex flex-col gap-1">
                    <span className="text-xs text-text-muted">hasNote (click badge to preview)</span>
                    <VerseBlock
                      number={3}
                      text="And God said, Let there be light: and there was light."
                      highlights={[{ start: 14, end: 32, color: "yellow" }]}
                      hasNote
                      noteTitle="Let There Be Light"
                      noteSubtitle="Genesis 1:3 · Updated today"
                      notePreview="God speaks light into being, separating it from the darkness."
                    />
                  </div>

                  <div className="flex flex-col gap-2">
                    <span className="text-xs text-text-muted">hasHighlight</span>
                    <BibleSelectToolbar activeColor="blue" />
                    <VerseBlock
                      number={4}
                      text="And God saw the light, that it was good: and God divided the light from the darkness."
                      highlights={[{ start: 0, end: 39, color: "blue" }]}
                    />
                  </div>
                </div>
              </ComponentShowcase>
            )}

            {/* ── 19. CHAPTER BLOCK ───────────────────────────────────────── */}
            {show("chapter-block") && (
              <ComponentShowcase
                id="chapter-block"
                title="ChapterBlock"
                description="Default, Interactions Active, Context Menu Open, Loading, and Empty states"
              >
                <ToggleGroup
                  variant="toggle"
                  appearance="elevated"
                  value={chapterVariant}
                  onChange={(v) =>
                    setChapterVariant(
                      v as "default" | "interactions" | "context" | "loading" | "empty",
                    )
                  }
                  options={[
                    { label: "Default", value: "default" },
                    { label: "Interactions", value: "interactions" },
                    { label: "Context Menu", value: "context" },
                    { label: "Loading", value: "loading" },
                    { label: "Empty", value: "empty" },
                  ]}
                />

                <div className="relative w-full">
                  {chapterVariant === "loading" && (
                    <div className="max-h-96 overflow-hidden">
                      <ChapterBlock bookId={1} chapterNumber={1} verses={[]} isLoading />
                    </div>
                  )}
                  {chapterVariant === "empty" && (
                    <ChapterBlock bookId={1} chapterNumber={1} verses={[]} isEmpty />
                  )}
                  {chapterVariant === "default" && (
                    <ChapterBlock bookId={1} chapterNumber={1} verses={MOCK_VERSES} isActive />
                  )}
                  {chapterVariant === "interactions" && (
                    <div className="flex flex-col gap-4">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <BibleSelectToolbar activeColor="yellow" />
                        <NoteInputToolbar placeholder="Quick margin note..." />
                      </div>
                      <ChapterBlock
                        bookId={1}
                        chapterNumber={1}
                        verses={MOCK_VERSES}
                        commentaryVerseRanges={[{ from: 1, to: 2 }]}
                        isActive
                      />
                    </div>
                  )}
                  {chapterVariant === "context" && (
                    <div className="relative">
                      <ChapterBlock bookId={1} chapterNumber={1} verses={MOCK_VERSES} isActive />
                      <div className="mt-4 sm:mt-0 sm:absolute sm:right-4 sm:top-20 z-20">
                        <Menu>
                          <MenuItem icon={Commentary} label="Commentary" onClick={() => {}} />
                          <MenuItem icon={Share} label="Share" onClick={() => {}} />
                          <MenuItem icon={Highlight} label="Highlight" rightIcon={ChevronRight} onClick={() => {}} />
                          <MenuItem icon={CrossRef} label="Cross Ref" onClick={() => {}} />
                          <MenuItem icon={AddNote} label="Add Note" rightIcon={ChevronRight} onClick={() => {}} />
                        </Menu>
                      </div>
                    </div>
                  )}
                </div>
              </ComponentShowcase>
            )}

            {/* ── 20. RESOURCE CARD & BIBLE VERSION MENU ──────────────────── */}
            {show("resource-card") && (
              <ComponentShowcase
                id="resource-card"
                title="Resource Card & Bible Version Menu"
                description="Default, Elevated, Selected, Local/Cloud states, Sub Menu via More, and 350px Bible Version Menu"
                canvasBg="surface-0"
              >
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 w-full items-start">
                  <div className="flex flex-col gap-2.5">
                    <span className="text-xs text-text-muted">ResourceCard variants</span>
                    <ResourceCard abbr="BSB" title="Berean Standard Bible" subtitle="Public Domain" isSelected isLocal onSelect={() => {}} />
                    <ResourceCard abbr="NIV" title="New International Version" subtitle="Cloud only" onSelect={() => {}} />
                    <ResourceCard abbr="MHC" title="Matthew Henry Commentary" subtitle="Elevated card" variant="elevated" isLocal onSelect={() => {}} />
                  </div>
                  <div className="flex flex-col gap-2.5">
                    <span className="text-xs text-text-muted">Bible Version Menu (350px)</span>
                    <BibleVersionMenu
                      selectedId={selectedVersion}
                      onSelect={setSelectedVersion}
                    />
                  </div>
                </div>
              </ComponentShowcase>
            )}

            {/* ── 21. RESOURCE PANEL TOGGLE BAR ───────────────────────────── */}
            {show("resource-toggle-bar") && (
              <ComponentShowcase
                id="resource-toggle-bar"
                title="Resource Panel Toggle Bar"
                description="Elevated pill switcher: All, Commentary, Lexicon, Concordance, Maps"
                canvasBg="surface-0"
              >
                <ResourcePanelToggleBar value={resourceTab} onChange={setResourceTab} />
              </ComponentShowcase>
            )}

            {/* ── 22. RESOURCES PANEL ─────────────────────────────────────── */}
            {show("resources-panel") && (
              <ComponentShowcase
                id="resources-panel"
                title="Resources Panel"
                description="Interactive 6-state panel: All, Commentary, Lexicon, Concordance, Maps, and Empty"
              >
                <div className="flex items-center justify-end w-full">
                  <Button
                    variant={resourcesEmpty ? "brand" : "secondary"}
                    size="sm"
                    onClick={() => setResourcesEmpty((v) => !v)}
                  >
                    {resourcesEmpty ? "Show Populated State" : "Preview Empty State"}
                  </Button>
                </div>
                <ResourcesPanelView
                  activeTab={resourceTab}
                  onTabChange={setResourceTab}
                  empty={resourcesEmpty}
                  onBrowseResources={() => setResourcesEmpty(false)}
                />
              </ComponentShowcase>
            )}

            {/* ── 23. SIDE PANE ───────────────────────────────────────────── */}
            {show("side-pane") && (
              <ComponentShowcase
                id="side-pane"
                title="SidePane"
                description="In-note TOC (NoteOutlinePane), Insert/Format/References inspector (NoteInspector), and Empty SidePane"
              >
                <div className="flex flex-wrap items-start justify-center gap-6 w-full">
                  <div className="flex flex-col gap-2">
                    <span className="text-xs text-text-muted">TOC (Left Pane)</span>
                    <div className="h-96 overflow-hidden rounded-xl border border-border-gray-1">
                      <NoteOutlinePane
                        noteTitle="Creation Study"
                        backLabel="Notes"
                        blocks={MOCK_NOTE_BLOCKS}
                        activeHeadingId={activeOutlineId}
                        onBack={() => {}}
                        onJumpToTop={() => setActiveOutlineId("top")}
                        onJumpToBlock={setActiveOutlineId}
                      />
                    </div>
                  </div>

                  <div className="flex flex-col gap-2">
                    <span className="text-xs text-text-muted">Insert / Format / References (Right Pane)</span>
                    <div className="h-120 overflow-hidden rounded-xl border border-border-gray-1">
                      <NoteInspector
                        meta={inspectorMeta}
                        blocks={MOCK_NOTE_BLOCKS}
                        activeBlock={MOCK_NOTE_BLOCKS[1]}
                        onUpdateMeta={(u) => setInspectorMeta((m) => ({ ...m, ...u }))}
                        onInsertBlock={() => {}}
                        onInsertTable={() => {}}
                        onOpenVersePicker={() => {}}
                        onOpenFilePicker={() => {}}
                        onCreateSubPage={() => {}}
                        onInsertVerseDirect={() => {}}
                        onFormatBlockType={() => {}}
                        onToggleInlineFormat={() => {}}
                        onSetBlockAlign={() => {}}
                        onSetBlockTint={() => {}}
                        onJumpToBlock={() => {}}
                      />
                    </div>
                  </div>

                  <div className="flex flex-col gap-2">
                    <span className="text-xs text-text-muted">Empty SidePane</span>
                    <SidePane />
                  </div>
                </div>
              </ComponentShowcase>
            )}

            {/* ── 24. NOTE BLOCKS & BODY ──────────────────────────────────── */}
            {show("note-blocks") && (
              <ComponentShowcase
                id="note-blocks"
                title="Note Blocks & Document Body"
                description="Headings (Title, Subtitle, H1–H3), Body Text & Caption (plain & highlighted), Lists, Bible Verse, Page, File, Divider, Table, and Slash Menu"
              >
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 w-full items-start">
                  {/* Main Note Body example */}
                  <div className="lg:col-span-2 flex flex-col gap-3 w-full p-5 rounded-xl bg-surface-1 border border-border-gray-1">
                    <HeadingBlock variant="title">Creation &amp; Covenant</HeadingBlock>
                    <HeadingBlock variant="subtitle">Expository outline for Genesis 1–2</HeadingBlock>
                    <DividerBlock />
                    <HeadingBlock variant="h1">1. In the Beginning</HeadingBlock>
                    <BodyTextBlock>
                      The opening declaration frames all of scripture: before time or form existed, God spoke with purpose and order.
                    </BodyTextBlock>
                    <BodyTextBlock highlightTint="brand">
                      Highlighted callout text block using the WCAG-verified light theme brand tint.
                    </BodyTextBlock>
                    <BodyTextBlock variant="caption" highlightTint="yellow">
                      Caption block — cross-reference John 1:1–5 and Colossians 1:16.
                    </BodyTextBlock>

                    <HeadingBlock variant="h2">2. Key Observations</HeadingBlock>
                    <div className="flex flex-col gap-1">
                      <ListItemBlock>Days 1–3 form the realms of light, sky/sea, and dry land.</ListItemBlock>
                      <ListItemBlock>Days 4–6 fill each corresponding realm with rulers and life.</ListItemBlock>
                    </div>
                    <div className="flex flex-col gap-1 pt-1">
                      <ListItemBlock ordered index={1}>Day One: Light separated from darkness.</ListItemBlock>
                      <ListItemBlock ordered index={2}>Day Two: Expanse dividing the waters.</ListItemBlock>
                    </div>

                    <HeadingBlock variant="h3">Scripture Anchor</HeadingBlock>
                    <VerseCard
                      fullWidth
                      reference="Genesis 1:1–3"
                      translation="BSB"
                      text="In the beginning God created the heavens and the earth. Now the earth was formless and void... And God said, Let there be light, and there was light."
                    />

                    <PageBlock title="Hebrew Word Study: Bara (Create)" subtitle="Sub-page · 4 blocks" />
                    <FileBlock fileName="genesis-1-outline.pdf" fileSize="312 KB" fileType="PDF" />

                    <TableBlock
                      headers={["Day", "Forming (1–3)", "Filling (4–6)"]}
                      rows={[
                        ["1 & 4", "Light & Darkness", "Sun, Moon & Stars"],
                        ["2 & 5", "Sky & Waters", "Birds & Sea Creatures"],
                        ["3 & 6", "Dry Land & Plants", "Animals & Humanity"],
                      ]}
                    />
                  </div>

                  {/* Slash Menu */}
                  <div className="flex flex-col items-center gap-2">
                    <span className="text-xs text-text-muted">Slash Menu</span>
                    <SlashMenu
                      activeIndex={slashIndex}
                      onSelect={(_type, idx) => setSlashIndex(idx)}
                    />
                  </div>
                </div>
              </ComponentShowcase>
            )}

            {/* ── 25. SHADER BACKGROUND ───────────────────────────────────── */}
            {show("shader") && (
              <ComponentShowcase id="shader" title="ShaderBackground" flush>
                <div className="relative w-full h-56">
                  <ShaderBackground />
                </div>
              </ComponentShowcase>
            )}

            {/* ── 26. ICONS ───────────────────────────────────────────────── */}
            {show("icons") && (
              <ComponentShowcase
                id="icons"
                title={`Icons (${filteredIcons.length} / ${ALL_ICONS.length})`}
                description="Complete icon registry exported from @Icons"
              >
                <div className="flex items-center gap-2 h-9 w-full max-w-xs px-3 rounded-full bg-surface-0 border border-border-gray-1">
                  <Icon icon={Search} size={14} color="muted" />
                  <input
                    type="text"
                    value={iconQuery}
                    onChange={(e) => setIconQuery(e.target.value)}
                    placeholder="Search icons..."
                    className="flex-1 min-w-0 bg-transparent text-sm text-text-primary placeholder:text-text-muted outline-none"
                  />
                </div>
                <div className="grid w-full grid-cols-3 sm:grid-cols-5 md:grid-cols-6 gap-3">
                  {filteredIcons.map(([name, IconComp]) => (
                    <div
                      key={name}
                      className="flex flex-col items-center justify-center gap-2 p-2 rounded-lg hover:bg-surface-2 transition-colors"
                    >
                      <div className="flex items-center justify-center w-12 h-12 bg-surface-1 border border-border-gray-1 rounded-lg element-box-shadow">
                        <Icon icon={IconComp} color="muted" size={16} />
                      </div>
                      <span className="text-[11px] font-medium text-text-muted text-center truncate w-full">
                        {name}
                      </span>
                    </div>
                  ))}
                </div>
              </ComponentShowcase>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
