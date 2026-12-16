import { useCallback, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "motion/react";
import { isTauri } from "@tauri-apps/api/core";
import {
  Button,
  ButtonTrigger,
  EmptyState,
  Icon,
  Input,
  Menu,
  MenuItem,
  ResourceCard,
  ToggleGroup,
} from "@components/primitives";
import {
  Bible,
  Cloud,
  Copy,
  Delete,
  Download,
  Edit,
  Info,
  Mail,
  Profile,
  Search,
  Settings as SettingsIcon,
  SignOut,
  Storage,
  Sync,
  System,
  XMark,
} from "@Icons";
import {
  updateCurrentUserDisplayName,
  useCurrentUser,
  useUserInitials,
} from "@/hooks/useCurrentUser";
import { useBibleStore } from "@/stores/bible.store";
import { useResourcesStore } from "@/stores/resources.store";
import { useUIStore, type SettingsDialogSection } from "@/stores/ui.store";
import {
  useSettingsStore,
  type DefaultPage,
  type SpellcheckerLanguage,
  type StartupBehavior,
} from "@/stores/settings.store";
import { supabase } from "@/lib/supabase";
import {
  formatBytes,
  getStorageBreakdown,
  type StorageBreakdown,
} from "@/lib/offline.service";
import { toast } from "@/lib/toast";

const APP_VERSION = "1.0.0";
const SUPPORT_EMAIL = "support@berrie.app";

function commentaryAbbr(name: string): string {
  const words = name
    .replace(/\s+commentary$/i, "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length >= 2) {
    return words
      .slice(0, 3)
      .map((w) => w[0])
      .join("")
      .toUpperCase();
  }
  return (words[0] ?? "COM").slice(0, 3).toUpperCase();
}

function SettingsPageHeader({ title, description }: { title: string; description: string }) {
  return (
    <div className="flex flex-col gap-1">
      <h2 className="text-2xl font-semibold leading-8 text-text-primary">{title}</h2>
      <p className="text-sm text-text-muted">{description}</p>
    </div>
  );
}

function SettingsGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h3 className="border-b border-border-gray-1 pb-3 text-base font-semibold text-text-primary">
        {title}
      </h3>
      <div className="divide-y divide-border-gray-1">{children}</div>
    </section>
  );
}

function SettingsSelectRow({
  title,
  description,
  value,
  options,
  onChange,
}: {
  title: string;
  description?: string;
  value: string;
  options: Array<{ value: string; label: string }>;
  onChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [menuPosition, setMenuPosition] = useState({ top: 0, left: 0 });
  const triggerRef = useRef<HTMLDivElement>(null);
  const selectedLabel = options.find((option) => option.value === value)?.label ?? value;

  function toggleMenu() {
    if (open) {
      setOpen(false);
      return;
    }

    const bounds = triggerRef.current?.getBoundingClientRect();
    if (bounds) {
      const menuWidth = 200;
      const menuHeight = Math.min(300, options.length * 42 + 16);
      const top =
        bounds.bottom + menuHeight + 8 > window.innerHeight && bounds.top > menuHeight
          ? bounds.top - menuHeight - 4
          : bounds.bottom + 4;
      const left = Math.max(8, Math.min(bounds.right - menuWidth, window.innerWidth - menuWidth - 8));
      setMenuPosition({ top, left });
    }
    setOpen(true);
  }

  return (
    <div className="flex items-center justify-between gap-6 py-4">
      <div className="flex min-w-0 flex-col gap-1">
        <span className="text-sm font-medium text-text-primary">{title}</span>
        {description && <span className="text-sm text-text-muted">{description}</span>}
      </div>
      <div ref={triggerRef} className="shrink-0">
        <ButtonTrigger
          open={open}
          onClick={toggleMenu}
          className="min-w-36 max-w-64"
        >
          {selectedLabel}
        </ButtonTrigger>
      </div>
      {open && createPortal(
        <>
          <div
            className="fixed inset-0 z-1000"
            aria-hidden="true"
            onClick={() => setOpen(false)}
          />
          <div className="fixed z-1001" style={menuPosition}>
            <Menu>
              {options.map((option) => (
                <MenuItem
                  key={option.value}
                  label={option.label}
                  selected={option.value === value}
                  onClick={() => {
                    onChange(option.value);
                    setOpen(false);
                  }}
                />
              ))}
            </Menu>
          </div>
        </>,
        document.body,
      )}
    </div>
  );
}

function SettingsSwitchRow({
  title,
  description,
  checked,
  onChange,
  badge,
}: {
  title: string;
  description?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  badge?: string;
}) {
  return (
    <div className="flex items-center justify-between gap-6 py-4">
      <div className="flex min-w-0 flex-col gap-1">
        <span className="flex items-center gap-2 text-sm font-medium text-text-primary">
          {title}
          {badge && <span className="rounded bg-surface-2 px-1.5 py-0.5 text-[10px] font-medium text-text-muted">{badge}</span>}
        </span>
        {description && <span className="text-sm text-text-muted">{description}</span>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={title}
        onClick={() => onChange(!checked)}
        className={`relative h-6 w-11 shrink-0 rounded-full p-1 transition-colors ${checked ? "bg-brand" : "bg-surface-3"}`}
      >
        <span
          className={`block h-4 w-4 rounded-full bg-white shadow-sm transition-transform ${checked ? "translate-x-5" : "translate-x-0"}`}
        />
      </button>
    </div>
  );
}

function ThemeMiniPreview({ dark }: { dark: boolean }) {
  return (
    <div className={`flex h-full w-full gap-1.5 p-2 ${dark ? "bg-[#242423]" : "bg-[#f2f2f0]"}`}>
      <div className={`flex w-1/3 flex-col gap-1 rounded-md p-1.5 ${dark ? "bg-[#30302e]" : "bg-white"}`}>
        <span className={`h-1.5 w-3/4 rounded-full ${dark ? "bg-[#777772]" : "bg-[#d5d5d1]"}`} />
        <span className={`h-1 w-full rounded-full ${dark ? "bg-[#555552]" : "bg-[#e5e5e1]"}`} />
        <span className={`h-1 w-4/5 rounded-full ${dark ? "bg-[#555552]" : "bg-[#e5e5e1]"}`} />
      </div>
      <div className={`flex flex-1 flex-col gap-1 rounded-md p-1.5 ${dark ? "bg-[#1b1b1a]" : "bg-white"}`}>
        <span className={`h-1.5 w-1/2 rounded-full ${dark ? "bg-[#aaa9a4]" : "bg-[#868681]"}`} />
        <div className={`flex-1 rounded-sm ${dark ? "bg-[#30302e]" : "bg-[#f4f4f2]"}`} />
      </div>
    </div>
  );
}

function ThemeChoice({
  value,
  label,
  selected,
  onClick,
}: {
  value: "system" | "light" | "dark";
  label: string;
  selected: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      aria-label={`${label} theme`}
      onClick={onClick}
      className={`rounded-xl border-2 p-1 text-left transition-colors ${
        selected ? "border-border-brand bg-surface-1" : "border-transparent hover:bg-surface-1"
      }`}
    >
      <div className="flex h-24 overflow-hidden rounded-lg">
        {value === "system" ? (
          <div className="grid w-full grid-cols-2">
            <ThemeMiniPreview dark={false} />
            <ThemeMiniPreview dark />
          </div>
        ) : (
          <ThemeMiniPreview dark={value === "dark"} />
        )}
      </div>
      <span className={`block px-2 py-2 text-center text-sm ${selected ? "font-medium text-text-brand" : "text-text-muted"}`}>
        {label}
      </span>
    </button>
  );
}

// ── Profile Section ──────────────────────────────────────────────────────────

function ProfileDetailRow({
  label,
  description,
  value,
  inputType = "text",
  editing,
  draft,
  saving,
  onEdit,
  onCancel,
  onDraftChange,
  onSave,
}: {
  label: string;
  description: string;
  value: string;
  inputType?: "text" | "email";
  editing: boolean;
  draft: string;
  saving: boolean;
  onEdit: () => void;
  onCancel: () => void;
  onDraftChange: (value: string) => void;
  onSave: (event: React.FormEvent<HTMLFormElement>) => void;
}) {
  if (editing) {
    return (
      <form onSubmit={onSave} className="flex flex-col gap-3 py-4">
        <Input
          label={label}
          type={inputType}
          value={draft}
          onChange={(event) => onDraftChange(event.target.value)}
          autoComplete={inputType === "email" ? "email" : "name"}
          required
        />
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" size="sm" onClick={onCancel}>
            Cancel
          </Button>
          <Button type="submit" variant="brand" size="sm" isDisabled={saving}>
            {saving ? "Saving…" : "Save"}
          </Button>
        </div>
      </form>
    );
  }

  return (
    <div className="flex items-center gap-4 py-4">
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="text-sm font-medium text-text-muted">{label}</span>
        <span className="truncate text-base text-text-primary">{value || "—"}</span>
        <span className="text-sm text-text-muted">{description}</span>
      </div>
      <Button
        variant="ghost"
        size="sm"
        icon={Edit}
        iconButton
        iconSize={16}
        iconColor="muted"
        aria-label={`Edit ${label.toLowerCase()}`}
        onClick={onEdit}
      />
    </div>
  );
}

function ProfileSection({ onSignOut }: { onSignOut: () => void }) {
  const { user, displayName } = useCurrentUser();
  const initials = useUserInitials();
  const [editingField, setEditingField] = useState<"name" | "email" | null>(null);
  const [draftName, setDraftName] = useState(displayName ?? "");
  const [draftEmail, setDraftEmail] = useState(user?.email ?? "");
  const [saving, setSaving] = useState(false);
  const avatarUrl =
    typeof user?.user_metadata?.avatar_url === "string"
      ? user.user_metadata.avatar_url
      : typeof user?.user_metadata?.picture === "string"
        ? user.user_metadata.picture
        : null;

  useEffect(() => {
    if (editingField !== "name") setDraftName(displayName ?? "");
    if (editingField !== "email") setDraftEmail(user?.email ?? "");
  }, [displayName, editingField, user?.email]);

  function editField(field: "name" | "email") {
    setDraftName(displayName ?? "");
    setDraftEmail(user?.email ?? "");
    setEditingField(field);
  }

  async function handleSaveField(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editingField) return;
    setSaving(true);
    try {
      if (editingField === "name") {
        const name = draftName.trim();
        if (!name) {
          toast.error("Please enter your name");
          return;
        }
        await updateCurrentUserDisplayName(name);
        toast.success("Profile updated");
      } else {
        const email = draftEmail.trim();
        if (!email) {
          toast.error("Please enter your email address");
          return;
        }
        const { error } = await supabase.auth.updateUser({ email });
        if (error) {
          toast.error(error.message || "Could not update your email address");
          return;
        }
        toast.info("Check your email to confirm the address change");
      }
      setEditingField(null);
    } catch {
      toast.error("Could not update your profile. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-0.5">
        <h2 className="text-2xl font-semibold leading-8 text-text-primary">My Account</h2>
        <p className="text-sm text-text-muted">Manage your profile and account details.</p>
      </div>

      <div className="flex flex-col items-center gap-5 rounded-2xl border border-border-gray-1 bg-surface-2 p-5 sm:flex-row sm:items-start sm:gap-6 sm:p-6">
        <div className="flex h-32 w-32 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border-gray-2 bg-surface-1 text-2xl font-semibold text-text-primary sm:h-40 sm:w-40">
          {avatarUrl ? (
            <img src={avatarUrl} alt={displayName || "Profile photo"} className="h-full w-full object-cover" />
          ) : initials ? (
            <span>{initials}</span>
          ) : (
            <Icon icon={Profile} size={40} color="muted" />
          )}
        </div>

        <div className="min-w-0 flex-1 divide-y divide-border-gray-1">
          <ProfileDetailRow
            label="Name"
            description="Your name is visible on documents you share with others."
            value={displayName || "Berrie Reader"}
            editing={editingField === "name"}
            draft={draftName}
            saving={saving}
            onEdit={() => editField("name")}
            onCancel={() => setEditingField(null)}
            onDraftChange={setDraftName}
            onSave={(event) => void handleSaveField(event)}
          />
          <ProfileDetailRow
            label="Email"
            description="Your email address is used to sign in to this account."
            value={user?.email ?? ""}
            inputType="email"
            editing={editingField === "email"}
            draft={draftEmail}
            saving={saving}
            onEdit={() => editField("email")}
            onCancel={() => setEditingField(null)}
            onDraftChange={setDraftEmail}
            onSave={(event) => void handleSaveField(event)}
          />
        </div>
      </div>

      <button
        type="button"
        onClick={onSignOut}
        className="w-full rounded-xl bg-surface-2 px-4 py-3 text-left text-sm font-medium text-text-brand transition-colors hover:bg-surface-3"
      >
        Sign Out
      </button>
    </div>
  );
}

function PasswordSection() {
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (password.length < 8) {
      toast.error("Use at least 8 characters for your password");
      return;
    }
    if (password !== confirmation) {
      toast.error("The passwords do not match");
      return;
    }

    setSaving(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) {
        toast.error(error.message || "Could not set your password");
        return;
      }
      setPassword("");
      setConfirmation("");
      toast.success("Password updated");
    } catch {
      toast.error("Could not set your password");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-col gap-8">
      <SettingsPageHeader
        title="Password"
        description="Set a password to sign in with your email address."
      />
      <SettingsGroup title="Set up password">
        <form onSubmit={(event) => void handleSubmit(event)} className="flex max-w-xl flex-col gap-4 py-5">
          <Input
            label="New password"
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
          />
          <Input
            label="Confirm password"
            type="password"
            autoComplete="new-password"
            value={confirmation}
            onChange={(event) => setConfirmation(event.target.value)}
            required
          />
          <div className="flex justify-end">
            <Button type="submit" variant="brand" size="sm" isDisabled={saving}>
              {saving ? "Saving…" : "Set password"}
            </Button>
          </div>
        </form>
      </SettingsGroup>
    </div>
  );
}

function AppearanceSection() {
  const theme = useUIStore((state) => state.theme);
  const setTheme = useUIStore((state) => state.setTheme);
  const highContrast = useSettingsStore((state) => state.highContrast);
  const setHighContrast = useSettingsStore((state) => state.setHighContrast);

  return (
    <div className="flex flex-col gap-8">
      <SettingsPageHeader
        title="Appearance"
        description="Choose how Berrie looks on this device."
      />
      <SettingsGroup title="Appearance">
        <div className="py-4">
          <div className="mb-3">
            <p className="text-sm font-medium text-text-primary">Theme</p>
            <p className="mt-1 text-sm text-text-muted">Use the system setting or choose a theme.</p>
          </div>
          <div className="grid grid-cols-1 gap-3 rounded-2xl bg-surface-2 p-3 sm:grid-cols-3 sm:gap-4 sm:p-4">
            <ThemeChoice value="system" label="System" selected={theme === "system"} onClick={() => setTheme("system")} />
            <ThemeChoice value="light" label="Light" selected={theme === "light"} onClick={() => setTheme("light")} />
            <ThemeChoice value="dark" label="Dark" selected={theme === "dark"} onClick={() => setTheme("dark")} />
          </div>
        </div>
        <SettingsSwitchRow
          title="High Contrast"
          description="Increase text and border contrast throughout the app."
          badge="Beta"
          checked={highContrast}
          onChange={setHighContrast}
        />
      </SettingsGroup>
    </div>
  );
}

function InputOptionsSection() {
  const enterToNewLine = useSettingsStore((state) => state.enterToNewLine);
  const setEnterToNewLine = useSettingsStore((state) => state.setEnterToNewLine);
  const spellcheckerLanguage = useSettingsStore((state) => state.spellcheckerLanguage);
  const setSpellcheckerLanguage = useSettingsStore((state) => state.setSpellcheckerLanguage);

  return (
    <div className="flex flex-col gap-8">
      <SettingsPageHeader
        title="Input Options"
        description="Set how typing and spellchecking work in Berrie."
      />
      <SettingsGroup title="Typing">
        <SettingsSwitchRow
          title="Use Enter to add a new line"
          description="Keep writing in the current note block when you press Enter."
          checked={enterToNewLine}
          onChange={setEnterToNewLine}
        />
        <SettingsSelectRow
          title="Spellchecker language"
          description="Choose the language used for spellchecking in notes."
          value={spellcheckerLanguage}
          options={[
            { value: "en-US", label: "English (United States)" },
            { value: "en-GB", label: "English (United Kingdom)" },
            { value: "en-AU", label: "English (Australia)" },
          ]}
          onChange={(value) => setSpellcheckerLanguage(value as SpellcheckerLanguage)}
        />
      </SettingsGroup>
    </div>
  );
}

function DesktopAppSection() {
  const startupBehavior = useSettingsStore((state) => state.startupBehavior);
  const setStartupBehavior = useSettingsStore((state) => state.setStartupBehavior);
  const defaultPage = useSettingsStore((state) => state.defaultPage);
  const setDefaultPage = useSettingsStore((state) => state.setDefaultPage);

  return (
    <div className="flex flex-col gap-8">
      <SettingsPageHeader
        title="Desktop App"
        description="Choose where Berrie opens when you start the desktop app."
      />
      <SettingsGroup title="Startup">
        <SettingsSelectRow
          title="On startup"
          description="Continue where you left off or open your default page."
          value={startupBehavior}
          options={[
            { value: "continue", label: "Continue where you left off" },
            { value: "default", label: "My default page" },
          ]}
          onChange={(value) => setStartupBehavior(value as StartupBehavior)}
        />
        <SettingsSelectRow
          title="Default page"
          description="Choose the page used when startup behavior is set to My default page."
          value={defaultPage}
          options={[
            { value: "last-visited", label: "Last visited" },
            { value: "recents", label: "Recents" },
            { value: "notes", label: "Notes" },
            { value: "bible", label: "Bible" },
          ]}
          onChange={(value) => setDefaultPage(value as DefaultPage)}
        />
        {!isTauri() && (
          <p className="py-3 text-xs text-text-muted">
            These startup options apply when using the Berrie desktop app.
          </p>
        )}
      </SettingsGroup>
    </div>
  );
}

function NotificationsSection() {
  const activity = useSettingsStore((state) => state.activityInAppNotifications);
  const setActivity = useSettingsStore((state) => state.setActivityInAppNotifications);
  const email = useSettingsStore((state) => state.emailNotifications);
  const setEmail = useSettingsStore((state) => state.setEmailNotifications);
  const announcements = useSettingsStore((state) => state.announcementsNotifications);
  const setAnnouncements = useSettingsStore((state) => state.setAnnouncementsNotifications);

  return (
    <div className="flex flex-col gap-8">
      <SettingsPageHeader
        title="Notifications"
        description="Choose which updates you want to receive."
      />
      <SettingsGroup title="Notifications">
        <SettingsSwitchRow
          title="Activity in app"
          description="Show activity and collaboration updates inside Berrie."
          checked={activity}
          onChange={setActivity}
        />
        <SettingsSwitchRow
          title="Send email notifications"
          description="Receive important account and activity updates by email."
          checked={email}
          onChange={setEmail}
        />
        <SettingsSwitchRow
          title="Announcements and updates"
          description="Hear about new features and product updates."
          checked={announcements}
          onChange={setAnnouncements}
        />
      </SettingsGroup>
    </div>
  );
}

function DeleteAccountPanel() {
  const { user } = useCurrentUser();

  return (
    <section className="flex flex-col gap-3">
      <h3 className="text-base font-semibold text-text-primary">Danger Zone</h3>
      <div className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-border-gray-1 bg-surface-2 p-4 sm:flex-row sm:items-center">
        <div className="flex min-w-0 flex-col gap-1">
          <span className="text-sm font-medium text-danger">Delete my account</span>
          <span className="text-sm text-text-muted">
            Contact support to request permanent account and data deletion.
          </span>
        </div>
        <Button
          variant="primary"
          size="sm"
          icon={Delete}
          iconSize={15}
          iconColor="danger"
          className="shrink-0 text-danger"
          onClick={() => {
            const subject = encodeURIComponent("Request to delete my Berrie account");
            const body = encodeURIComponent(`Account email: ${user?.email ?? ""}`);
            window.location.href = `mailto:${SUPPORT_EMAIL}?subject=${subject}&body=${body}`;
          }}
        >
          Contact support
        </Button>
      </div>
    </section>
  );
}

function AboutSection() {
  const platform = isTauri() ? "Desktop app" : "Web app";

  return (
    <div className="flex flex-col gap-8">
      <SettingsPageHeader title="About" description="About Berrie and this app." />
      <SettingsGroup title="Berrie">
        <div className="flex items-center justify-between gap-6 py-4">
          <div className="flex min-w-0 flex-col gap-1">
            <span className="text-sm font-medium text-text-primary">Berrie</span>
            <span className="text-sm text-text-muted">Bible reading and note taking.</span>
          </div>
          <span className="text-sm text-text-muted">Version {APP_VERSION}</span>
        </div>
        <div className="flex items-center justify-between gap-6 py-4">
          <span className="text-sm font-medium text-text-primary">Platform</span>
          <span className="text-sm text-text-muted">{platform}</span>
        </div>
        <div className="flex items-center justify-between gap-6 py-4">
          <span className="text-sm font-medium text-text-primary">Support</span>
          <a className="text-sm text-text-brand hover:underline" href={`mailto:${SUPPORT_EMAIL}`}>
            {SUPPORT_EMAIL}
          </a>
        </div>
      </SettingsGroup>
    </div>
  );
}

// ── Storage Section ──────────────────────────────────────────────────────────

function StorageSection({
  onGoToDownloads,
}: {
  onGoToDownloads: () => void;
}) {
  const localTranslationIds = useResourcesStore((s) => s.localTranslationIds);
  const localCommentaryIds = useResourcesStore((s) => s.localCommentaryIds);
  const removeTranslation = useResourcesStore((s) => s.removeTranslation);
  const removeCommentary = useResourcesStore((s) => s.removeCommentary);
  const clearAllDownloads = useResourcesStore((s) => s.clearAllDownloads);
  const clearMemoryCaches = useResourcesStore((s) => s.clearMemoryCaches);

  const [breakdown, setBreakdown] = useState<StorageBreakdown | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [confirmClearAll, setConfirmClearAll] = useState(false);

  const refreshBreakdown = useCallback(async () => {
    setRefreshing(true);
    try {
      const [next] = await Promise.all([
        getStorageBreakdown(),
        new Promise((r) => setTimeout(r, 500)),
      ]);
      setBreakdown(next);
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    void getStorageBreakdown().then((next) => {
      if (active) setBreakdown(next);
    });
    return () => {
      active = false;
    };
  }, [localTranslationIds.length, localCommentaryIds.length]);

  const totalBytes = breakdown?.totalAppBytes ?? 0;
  const pct = (part: number) =>
    totalBytes > 0 ? Math.max(part > 0 ? 4 : 0, Math.round((part / totalBytes) * 100)) : 0;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <h2 className="text-2xl font-semibold leading-8 text-text-primary">Storage &amp; Downloads</h2>
          <p className="text-sm text-text-muted">
            Inspect offline Bible data, notes cache, and free up device space.
          </p>
        </div>
        <Button
          variant="primary"
          size="sm"
          icon={Sync}
          iconSize={15}
          iconColor="muted"
          iconClassName={refreshing ? "animate-spin" : undefined}
          isDisabled={refreshing}
          onClick={() => void refreshBreakdown()}
        >
          Refresh
        </Button>
      </div>

      {/* Overview card */}
      <div className="flex flex-col gap-3.5 p-4 rounded-2xl bg-surface-1 border border-border-gray-1 element-box-shadow">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-sm font-medium text-text-primary">Local storage used</span>
          <span className="text-base font-semibold text-text-primary tabular-nums">
            {!breakdown ? "Calculating…" : formatBytes(totalBytes)}
          </span>
        </div>

        {/* Segmented usage bar */}
        <div className="w-full h-2.5 rounded-full bg-surface-2 overflow-hidden flex">
          {breakdown && breakdown.translationsBytes > 0 && (
            <div
              className="h-full bg-[#3b8af7] transition-all"
              style={{ width: `${pct(breakdown.translationsBytes)}%` }}
              title={`Bible translations: ${formatBytes(breakdown.translationsBytes)}`}
            />
          )}
          {breakdown && breakdown.commentariesBytes > 0 && (
            <div
              className="h-full bg-success transition-all"
              style={{ width: `${pct(breakdown.commentariesBytes)}%` }}
              title={`Commentaries: ${formatBytes(breakdown.commentariesBytes)}`}
            />
          )}
          {breakdown && breakdown.notesLocalStorageBytes > 0 && (
            <div
              className="h-full bg-warning transition-all"
              style={{ width: `${pct(breakdown.notesLocalStorageBytes)}%` }}
              title={`Notes & workspace: ${formatBytes(breakdown.notesLocalStorageBytes)}`}
            />
          )}
        </div>

        {/* Category breakdown */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <div className="flex flex-col gap-0.5 p-3 rounded-xl bg-surface-0 border border-border-gray-1">
            <span className="flex items-center gap-1.5 text-xs text-text-muted">
              <span className="w-2 h-2 rounded-full bg-[#3b8af7]" />
              Bible translations
            </span>
            <span className="text-sm font-medium text-text-primary tabular-nums">
              {formatBytes(breakdown?.translationsBytes ?? 0)}
            </span>
          </div>
          <div className="flex flex-col gap-0.5 p-3 rounded-xl bg-surface-0 border border-border-gray-1">
            <span className="flex items-center gap-1.5 text-xs text-text-muted">
              <span className="w-2 h-2 rounded-full bg-success" />
              Commentaries
            </span>
            <span className="text-sm font-medium text-text-primary tabular-nums">
              {formatBytes(breakdown?.commentariesBytes ?? 0)}
            </span>
          </div>
          <div className="flex flex-col gap-0.5 p-3 rounded-xl bg-surface-0 border border-border-gray-1">
            <span className="flex items-center gap-1.5 text-xs text-text-muted">
              <span className="w-2 h-2 rounded-full bg-warning" />
              Notes &amp; preferences
            </span>
            <span className="text-sm font-medium text-text-primary tabular-nums">
              {formatBytes(
                (breakdown?.notesLocalStorageBytes ?? 0) +
                  (breakdown?.otherLocalStorageBytes ?? 0),
              )}
            </span>
          </div>
        </div>

        {breakdown?.quotaBytes && (
          <p className="text-xs text-text-muted">
            Device storage quota available: {formatBytes(breakdown.quotaBytes)}
          </p>
        )}
      </div>

      {/* Downloaded items list */}
      <div className="flex flex-col gap-3 p-4 rounded-2xl bg-surface-1 border border-border-gray-1 element-box-shadow">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-medium text-text-primary">Downloaded offline content</h3>
          <Button variant="ghost" size="sm" onClick={onGoToDownloads}>
            Manage downloads
          </Button>
        </div>

        {breakdown &&
        breakdown.translations.length === 0 &&
        breakdown.commentaries.length === 0 ? (
          <EmptyState
            icon={Download}
            title="No offline downloads yet"
            description="Download Bible translations or commentaries to read and study without an internet connection."
            action={{
              label: "Browse downloads",
              onClick: onGoToDownloads,
            }}
          />
        ) : (
          <div className="flex flex-col gap-2">
            {breakdown?.translations.map((t) => (
              <div
                key={`t-${t.id}`}
                className="flex items-center justify-between gap-3 px-3 py-2 rounded-xl bg-surface-0 border border-border-gray-1"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="flex items-center justify-center w-9 h-9 rounded-lg bg-surface-1 border border-border-gray-1 text-xs font-medium text-text-primary shrink-0">
                    {t.abbreviation}
                  </span>
                  <div className="flex flex-col min-w-0">
                    <span className="text-sm font-medium text-text-primary truncate">
                      {t.title}
                    </span>
                    <span className="text-xs text-text-muted">
                      {t.verseCount.toLocaleString()} verses · {formatBytes(t.byteSize)}
                    </span>
                  </div>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  icon={Delete}
                  iconSize={15}
                  iconColor="danger"
                  onClick={() => void removeTranslation(t.id)}
                  className="text-danger shrink-0"
                >
                  Remove
                </Button>
              </div>
            ))}

            {breakdown?.commentaries.map((c) => (
              <div
                key={`c-${c.id}`}
                className="flex items-center justify-between gap-3 px-3 py-2 rounded-xl bg-surface-0 border border-border-gray-1"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="flex items-center justify-center w-9 h-9 rounded-lg bg-surface-1 border border-border-gray-1 text-xs font-medium text-text-muted shrink-0">
                    {commentaryAbbr(c.name)}
                  </span>
                  <div className="flex flex-col min-w-0">
                    <span className="text-sm font-medium text-text-primary truncate">
                      {c.name}
                    </span>
                    <span className="text-xs text-text-muted">
                      {c.entryCount.toLocaleString()} entries · {formatBytes(c.byteSize)}
                    </span>
                  </div>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  icon={Delete}
                  iconSize={15}
                  iconColor="danger"
                  onClick={() => void removeCommentary(c.id)}
                  className="text-danger shrink-0"
                >
                  Remove
                </Button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Maintenance actions */}
      <div className="flex flex-col gap-3 p-4 rounded-2xl bg-surface-1 border border-border-gray-1 element-box-shadow">
        <h3 className="text-sm font-medium text-text-primary">Maintenance</h3>

        <div className="flex items-center justify-between gap-3 py-1.5 border-b border-border-gray-0">
          <div className="flex flex-col">
            <span className="text-sm text-text-primary">Clear session reading cache</span>
            <span className="text-xs text-text-muted">
              Clears temporary in-memory chapter caches. Keeps offline downloads and notes intact.
            </span>
          </div>
          <Button variant="primary" size="sm" onClick={clearMemoryCaches} className="shrink-0">
            Clear cache
          </Button>
        </div>

        <div className="flex items-center justify-between gap-3 pt-1">
          <div className="flex flex-col">
            <span className="text-sm text-text-primary">Remove all offline downloads</span>
            <span className="text-xs text-text-muted">
              Deletes all locally stored Bible translations and commentaries. Your notes are not affected.
            </span>
          </div>
          {confirmClearAll ? (
            <div className="flex items-center gap-2 shrink-0">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setConfirmClearAll(false)}
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                icon={Delete}
                iconSize={14}
                iconColor="danger"
                className="text-danger"
                onClick={() => {
                  setConfirmClearAll(false);
                  void clearAllDownloads().then(() => refreshBreakdown());
                }}
              >
                Confirm
              </Button>
            </div>
          ) : (
            <Button
              variant="primary"
              size="sm"
              icon={Delete}
              iconSize={14}
              iconColor="danger"
              isDisabled={
                (breakdown?.translations.length ?? 0) === 0 &&
                (breakdown?.commentaries.length ?? 0) === 0
              }
              onClick={() => setConfirmClearAll(true)}
              className="text-danger shrink-0"
            >
              Remove all
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Downloads Section ────────────────────────────────────────────────────────

function DownloadsSection() {
  const [tab, setTab] = useState<"translations" | "commentaries">("translations");

  const translations = useBibleStore((s) => s.translations);
  const activeTranslation = useBibleStore((s) => s.activeTranslation);
  const setActiveTranslation = useBibleStore((s) => s.setActiveTranslation);
  const loadTranslations = useBibleStore((s) => s.loadTranslations);

  const commentaries = useResourcesStore((s) => s.commentaries);
  const activeCommentaryId = useResourcesStore((s) => s.activeCommentaryId);
  const setActiveCommentary = useResourcesStore((s) => s.setActiveCommentary);
  const loadCommentaries = useResourcesStore((s) => s.loadCommentaries);
  const hydrateOfflineDownloads = useResourcesStore((s) => s.hydrateOfflineDownloads);
  const localTranslationIds = useResourcesStore((s) => s.localTranslationIds);
  const localCommentaryIds = useResourcesStore((s) => s.localCommentaryIds);
  const downloadedTranslations = useResourcesStore((s) => s.downloadedTranslations);
  const downloadedCommentaries = useResourcesStore((s) => s.downloadedCommentaries);
  const downloadProgress = useResourcesStore((s) => s.downloadProgress);
  const downloadTranslation = useResourcesStore((s) => s.downloadTranslation);
  const removeTranslation = useResourcesStore((s) => s.removeTranslation);
  const downloadCommentary = useResourcesStore((s) => s.downloadCommentary);
  const removeCommentary = useResourcesStore((s) => s.removeCommentary);
  const pauseDownload = useResourcesStore((s) => s.pauseDownload);

  useEffect(() => {
    void hydrateOfflineDownloads();
    if (translations.length === 0) void loadTranslations();
    if (commentaries.length === 0) void loadCommentaries();
  }, [
    commentaries.length,
    hydrateOfflineDownloads,
    loadCommentaries,
    loadTranslations,
    translations.length,
  ]);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <h2 className="text-2xl font-semibold leading-8 text-text-primary">Downloads</h2>
          <p className="text-sm text-text-muted">
            Save Bible translations and commentaries on this device for offline study.
          </p>
        </div>

        <ToggleGroup
          variant="toggle"
          value={tab}
          onChange={(v) => setTab(v as "translations" | "commentaries")}
          options={[
            { label: "Bibles", value: "translations" },
            { label: "Commentaries", value: "commentaries" },
          ]}
        />
      </div>

      {tab === "translations" && (
        <div className="flex flex-col gap-2">
          {translations.length === 0 ? (
            <EmptyState
              icon={Bible}
              title="Loading translations"
              description="Fetching available Bible translations…"
            />
          ) : (
            translations.map((t) => {
              const key = `translation:${t.id}`;
              const progress = downloadProgress[key];
              const meta = downloadedTranslations[t.id];
              const isLocal = localTranslationIds.includes(t.id);
              const downloadStatus = progress
                ? progress.paused
                  ? ("paused" as const)
                  : ("downloading" as const)
                : ("idle" as const);

              const subtitle = progress
                ? progress.paused
                  ? `Paused · ${progress.percent}% (${progress.completed}/${progress.total} chapters)`
                  : progress.phase === "preparing"
                    ? "Preparing chapters…"
                    : progress.phase === "saving"
                      ? "Finalizing offline storage…"
                      : `Downloading… ${progress.percent}% (${progress.completed}/${progress.total} chapters)`
                : meta
                  ? `Downloaded · ${meta.verseCount.toLocaleString()} verses · ${formatBytes(meta.byteSize)}`
                  : `${t.license ?? "Public Domain"} · Cloud only`;

              return (
                <ResourceCard
                  key={t.id}
                  variant="elevated"
                  abbr={t.abbreviation}
                  title={t.title}
                  subtitle={subtitle}
                  isSelected={activeTranslation?.id === t.id}
                  isLocal={isLocal}
                  downloadStatus={downloadStatus}
                  downloadProgress={progress?.percent ?? 0}
                  onSelect={() => {
                    setActiveTranslation(t);
                    toast.success(`Switched active translation to ${t.abbreviation}`);
                  }}
                  onDownload={() => void downloadTranslation(t.id)}
                  onPause={() => pauseDownload(key)}
                  onResume={() => void downloadTranslation(t.id)}
                  onRemove={() => void removeTranslation(t.id)}
                  onDelete={() => void removeTranslation(t.id)}
                />
              );
            })
          )}
        </div>
      )}

      {tab === "commentaries" && (
        <div className="flex flex-col gap-2">
          {commentaries.length === 0 ? (
            <EmptyState
              icon={Cloud}
              title="No commentaries available"
              description="Commentaries will appear here once loaded from your library."
            />
          ) : (
            commentaries.map((c) => {
              const key = `commentary:${c.id}`;
              const progress = downloadProgress[key];
              const meta = downloadedCommentaries[c.id];
              const isLocal = localCommentaryIds.includes(c.id);
              const downloadStatus = progress
                ? progress.paused
                  ? ("paused" as const)
                  : ("downloading" as const)
                : ("idle" as const);

              const subtitle = progress
                ? progress.paused
                  ? `Paused · ${progress.percent}% (${progress.completed.toLocaleString()} entries)`
                  : progress.phase === "saving"
                    ? "Saving commentary entries…"
                    : `Downloading… ${progress.percent}% (${progress.completed.toLocaleString()} entries)`
                : meta
                  ? `Downloaded · ${meta.entryCount.toLocaleString()} entries · ${formatBytes(meta.byteSize)}`
                  : `${c.author ?? "Study Commentary"} · Cloud only`;

              return (
                <ResourceCard
                  key={c.id}
                  variant="elevated"
                  abbr={commentaryAbbr(c.name)}
                  title={c.name}
                  subtitle={subtitle}
                  isSelected={activeCommentaryId === c.id}
                  isLocal={isLocal}
                  downloadStatus={downloadStatus}
                  downloadProgress={progress?.percent ?? 0}
                  onSelect={() => {
                    setActiveCommentary(c.id);
                    toast.success(`Selected ${c.name}`);
                  }}
                  onDownload={() => void downloadCommentary(c.id)}
                  onPause={() => pauseDownload(key)}
                  onResume={() => void downloadCommentary(c.id)}
                  onRemove={() => void removeCommentary(c.id)}
                  onDelete={() => void removeCommentary(c.id)}
                />
              );
            })
          )}
        </div>
      )}
    </div>
  );
}

// ── Support Section ──────────────────────────────────────────────────────────

const SHORTCUTS: Array<{ keys: string; action: string }> = [
  { keys: "/", action: "Open block command menu in Notes" },
  { keys: "@matthew:1:4", action: "Insert an inline Bible VerseCard" },
  { keys: "Tab / →", action: "Accept inline verse suggestion" },
  { keys: "Cmd / Ctrl + Z", action: "Undo note edit" },
  { keys: "Cmd / Ctrl + Shift + Z", action: "Redo note edit" },
  { keys: "Cmd / Ctrl + B / I / U", action: "Format selected text or the whole block" },
];

function SupportSection() {
  const activeTranslation = useBibleStore((s) => s.activeTranslation);
  const localTranslationIds = useResourcesStore((s) => s.localTranslationIds);
  const localCommentaryIds = useResourcesStore((s) => s.localCommentaryIds);
  const platform = isTauri() ? "Desktop (Tauri)" : "Web";

  function handleCopyDiagnostics() {
    const info = [
      `Berrie v${APP_VERSION}`,
      `Platform: ${platform}`,
      `Active Translation: ${activeTranslation?.abbreviation ?? "None"}`,
      `Offline Translations: ${localTranslationIds.length}`,
      `Offline Commentaries: ${localCommentaryIds.length}`,
      `Online: ${typeof navigator !== "undefined" ? String(navigator.onLine) : "unknown"}`,
      `User-Agent: ${typeof navigator !== "undefined" ? navigator.userAgent : "unknown"}`,
    ].join("\n");

    navigator.clipboard
      .writeText(info)
      .then(() => toast.success("Diagnostics copied to clipboard"))
      .catch(() => toast.error("Failed to copy diagnostics"));
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-0.5">
        <h2 className="text-2xl font-semibold leading-8 text-text-primary">Support</h2>
        <p className="text-sm text-text-muted">
          Keyboard shortcuts, diagnostics, and ways to reach the Berrie team.
        </p>
      </div>

      {/* Contact card */}
      <div className="flex flex-col gap-3.5 p-4 rounded-2xl bg-surface-1 border border-border-gray-1 element-box-shadow">
        <div className="flex flex-col gap-1">
          <h3 className="text-sm font-medium text-text-primary">Need help or found a bug?</h3>
          <p className="text-sm text-text-muted">
            Email us anytime at{" "}
            <span className="text-text-primary font-medium">{SUPPORT_EMAIL}</span> and include
            your diagnostics snippet for faster troubleshooting.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="brand"
            size="sm"
            icon={Mail}
            iconSize={15}
            onClick={() => {
              window.open(
                `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(`Berrie v${APP_VERSION} Support`)}`,
                "_blank",
              );
            }}
          >
            Email support
          </Button>
          <Button
            variant="primary"
            size="sm"
            icon={Copy}
            iconSize={15}
            iconColor="muted"
            onClick={() => {
              navigator.clipboard
                .writeText(SUPPORT_EMAIL)
                .then(() => toast.success("Support email copied"))
                .catch(() => toast.error("Failed to copy"));
            }}
          >
            Copy email
          </Button>
        </div>
      </div>

      {/* Keyboard shortcuts */}
      <div className="flex flex-col gap-2.5 p-4 rounded-2xl bg-surface-1 border border-border-gray-1 element-box-shadow">
        <h3 className="text-sm font-medium text-text-primary">Keyboard shortcuts</h3>
        <div className="flex flex-col divide-y divide-border-gray-0">
          {SHORTCUTS.map((row) => (
            <div
              key={row.keys}
              className="flex items-center justify-between gap-4 py-2 text-sm"
            >
              <span className="text-text-muted">{row.action}</span>
              <kbd className="px-2 py-0.5 rounded-md bg-surface-0 border border-border-gray-1 text-xs font-mono text-text-primary shrink-0">
                {row.keys}
              </kbd>
            </div>
          ))}
        </div>
      </div>

      {/* App diagnostics */}
      <div className="flex items-center justify-between gap-3 p-4 rounded-2xl bg-surface-1 border border-border-gray-1 element-box-shadow">
        <div className="flex flex-col gap-0.5">
          <span className="text-sm font-medium text-text-primary">
            Berrie v{APP_VERSION} · {platform}
          </span>
          <span className="text-xs text-text-muted">
            {localTranslationIds.length} offline Bibles · {localCommentaryIds.length} offline commentaries
          </span>
        </div>
        <Button
          variant="primary"
          size="sm"
          icon={Copy}
          iconSize={15}
          iconColor="muted"
          onClick={handleCopyDiagnostics}
        >
          Copy diagnostics
        </Button>
      </div>

      <DeleteAccountPanel />
    </div>
  );
}

// ── Settings Modal Dialog ────────────────────────────────────────────────────

const SIDEBAR_GROUPS: Array<{
  label: string;
  items: Array<{
    section: SettingsDialogSection;
    label: string;
    icon?: typeof Profile;
  }>;
}> = [
  {
    label: "Account",
    items: [
      { section: "profile", label: "Profile", icon: Profile },
      { section: "password", label: "Password", icon: SettingsIcon },
      { section: "support", label: "Support", icon: Mail },
      { section: "logout", label: "Log out", icon: SignOut },
    ],
  },
  {
    label: "Preferences",
    items: [
      { section: "appearance", label: "Appearance", icon: SettingsIcon },
      { section: "input-options", label: "Input Options", icon: Search },
      { section: "desktop-app", label: "Desktop App", icon: System },
    ],
  },
  {
    label: "",
    items: [
      { section: "notifications", label: "Notifications", icon: Mail },
      { section: "storage", label: "Storage & Downloads", icon: Storage },
    ],
  },
];

export function SettingsDialog() {
  const open = useUIStore((s) => s.settingsDialogOpen);
  const section = useUIStore((s) => s.settingsDialogSection);
  const openSettingsDialog = useUIStore((s) => s.openSettingsDialog);
  const closeSettingsDialog = useUIStore((s) => s.closeSettingsDialog);
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState("");
  const normalizedSearch = searchQuery.trim().toLowerCase();
  const aboutVisible = !normalizedSearch || "about".includes(normalizedSearch);

  const visibleGroups = SIDEBAR_GROUPS
    .map((group) => ({
      ...group,
      items: group.items.filter((item) =>
        `${group.label} ${item.label}`.toLowerCase().includes(normalizedSearch),
      ),
    }))
    .filter((group) => group.items.length > 0);
  const selectedSection = section === "downloads" ? "storage" : section;

  async function handleSignOut() {
    const { error } = await supabase.auth.signOut();
    if (error) {
      toast.error("Could not log out. Please try again.");
      return;
    }
    toast.info("Signed out");
    closeSettingsDialog();
    navigate("/auth", { replace: true });
  }

  async function handleSidebarSelect(nextSection: SettingsDialogSection) {
    if (nextSection === "logout") return handleSignOut();
    openSettingsDialog(nextSection);
  }

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        closeSettingsDialog();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [closeSettingsDialog, open]);

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="Settings"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          onClick={closeSettingsDialog}
          className="fixed inset-0 z-1000 flex items-center justify-center  px-70 py-20 bg-black/25"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 8 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="relative flex w-full h-full rounded-2xl bg-surface-1 border border-border-gray-1 element-box-shadow overflow-hidden"
          >
            {/* Close button */}
            <div className="absolute top-3.5 right-3.5 z-10">
              <Button
                variant="ghost"
                size="sm"
                icon={XMark}
                iconButton
                iconSize={16}
                iconColor="muted"
                aria-label="Close settings"
                onClick={closeSettingsDialog}
                className="h-8! w-8!"
              />
            </div>

            {/* Settings navigation */}
            <aside
              aria-label="Settings sections"
              className="flex h-full w-72 shrink-0 flex-col gap-4 overflow-y-auto border-r border-border-gray-1 bg-surface-0 px-3 py-4"
            >
              <Input
                type="search"
                icon={Search}
                placeholder="Search settings"
                aria-label="Search settings"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                className="rounded-lg"
              />
              <nav aria-label="Settings" className="flex flex-1 flex-col gap-4">
                {visibleGroups.map((group, groupIndex) => (
                  <section key={group.label || `settings-group-${groupIndex}`} className="flex flex-col gap-1">
                    {group.label && (
                      <h2 className="px-2 pt-1 text-xs font-semibold text-text-muted">
                        {group.label}
                      </h2>
                    )}
                    <div className="flex flex-col gap-0.5">
                      {group.items.map((item) => (
                        <button
                          key={item.section}
                          type="button"
                          aria-current={selectedSection === item.section ? "page" : undefined}
                          onClick={() => void handleSidebarSelect(item.section)}
                          className={`flex min-h-9 w-full items-center gap-2 rounded-lg border px-2.5 py-1.5 text-left text-sm transition-colors ${
                            selectedSection === item.section
                              ? "border-border-brand bg-surface-2 text-text-primary"
                              : "border-transparent text-text-primary hover:bg-surface-2"
                          }`}
                        >
                          {item.icon && <Icon icon={item.icon} size={16} color="muted" />}
                          <span className="truncate">{item.label}</span>
                        </button>
                      ))}
                    </div>
                  </section>
                ))}
                {visibleGroups.length === 0 && !aboutVisible && (
                  <p className="px-2 py-3 text-sm text-text-muted">No settings found.</p>
                )}
              </nav>
              {aboutVisible && (
                <div className="border-t border-border-gray-1 pt-3">
                  <button
                    type="button"
                    aria-current={selectedSection === "about" ? "page" : undefined}
                    onClick={() => openSettingsDialog("about")}
                    className={`flex min-h-9 w-full items-center gap-2 rounded-lg border px-2.5 py-1.5 text-left text-sm transition-colors ${
                      selectedSection === "about"
                        ? "border-border-brand bg-surface-2 text-text-primary"
                        : "border-transparent text-text-primary hover:bg-surface-2"
                    }`}
                  >
                    <Icon icon={Info} size={16} color="muted" />
                    <span>About</span>
                  </button>
                </div>
              )}
            </aside>

            {/* Section content */}
            <div className="h-full min-w-0 flex-1 overflow-y-auto px-8 py-8 pr-14">
              {section === "profile" && (
                <ProfileSection onSignOut={() => void handleSignOut()} />
              )}
              {section === "password" && <PasswordSection />}
              {section === "appearance" && <AppearanceSection />}
              {section === "input-options" && <InputOptionsSection />}
              {section === "desktop-app" && <DesktopAppSection />}
              {section === "notifications" && <NotificationsSection />}
              {section === "storage" && (
                <StorageSection
                  onGoToDownloads={() => openSettingsDialog("downloads")}
                />
              )}
              {section === "downloads" && <DownloadsSection />}
              {section === "support" && <SupportSection />}
              {section === "about" && <AboutSection />}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
