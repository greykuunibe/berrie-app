import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { isTauri } from "@tauri-apps/api/core";
import {
  Button,
  EmptyState,
  Icon,
  Input,
  MenuDivider,
  MenuItem,
  ResourceCard,
  ToggleGroup,
} from "@components/primitives";
import {
  Bible,
  Check,
  ChevronLeft,
  Cloud,
  Copy,
  Delete,
  Download,
  Mail,
  Profile,
  SignOut,
  Storage,
  Sync,
  XMark,
} from "@Icons";
import {
  updateCurrentUserDisplayName,
  useCurrentUser,
  useUserInitials,
} from "@/hooks/useCurrentUser";
import { useBibleStore } from "@/stores/bible.store";
import { useResourcesStore } from "@/stores/resources.store";
import { useNotesStore } from "@/stores/notes.store";
import { useTabsStore } from "@/stores/tabs.store";
import { supabase } from "@/lib/supabase";
import {
  formatBytes,
  getStorageBreakdown,
  type StorageBreakdown,
} from "@/lib/offline.service";
import { toast } from "@/lib/toast";

type SettingsSection = "profile" | "storage" | "downloads" | "sync" | "support";

const VALID_SECTIONS: SettingsSection[] = [
  "profile",
  "storage",
  "downloads",
  "sync",
  "support",
];

const APP_VERSION = "1.0.0";
const SUPPORT_EMAIL = "support@berrie.app";

function parseSection(raw: string | null): SettingsSection {
  if (raw && VALID_SECTIONS.includes(raw as SettingsSection)) {
    return raw as SettingsSection;
  }
  return "profile";
}

function formatRelativeDate(iso: string | null | undefined): string {
  if (!iso) return "Never";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "Unknown";
  return d.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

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

// ── Profile Section ──────────────────────────────────────────────────────────

function ProfileSection() {
  const { user, displayName } = useCurrentUser();
  const initials = useUserInitials();
  const navigate = useNavigate();

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [saving, setSaving] = useState(false);
  const [initializedFor, setInitializedFor] = useState<string | null>(null);

  const nameKey = `${user?.id ?? ""}:${displayName ?? ""}`;
  if (initializedFor !== nameKey) {
    setInitializedFor(nameKey);
    const parts = (displayName ?? "").trim().split(/\s+/).filter(Boolean);
    setFirstName(parts[0] ?? "");
    setLastName(parts.slice(1).join(" "));
  }

  const combinedName = `${firstName} ${lastName}`.trim();
  const isDirty = combinedName !== (displayName ?? "").trim();

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!combinedName) {
      toast.error("Please enter your name");
      return;
    }
    setSaving(true);
    try {
      await updateCurrentUserDisplayName(combinedName);
      toast.success("Profile updated");
    } catch {
      toast.error("Could not update profile. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  async function handleSignOut() {
    await supabase.auth.signOut();
    toast.info("Signed out");
    navigate("/auth", { replace: true });
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-xl font-semibold text-text-primary">Profile</h1>
        <p className="text-sm text-text-muted">
          Manage your personal details and account session.
        </p>
      </div>

      {/* Identity summary */}
      <div className="flex items-center gap-4 p-5 rounded-2xl bg-surface-1 border border-border-gray-1 element-box-shadow">
        <div className="flex items-center justify-center w-14 h-14 rounded-full bg-surface-2 border border-border-gray-1 shrink-0">
          {initials ? (
            <span className="text-lg font-semibold text-text-primary">{initials}</span>
          ) : (
            <Icon icon={Profile} size={22} color="muted" />
          )}
        </div>
        <div className="flex flex-col min-w-0 flex-1">
          <span className="text-base font-medium text-text-primary truncate">
            {displayName || "Berrie Reader"}
          </span>
          <span className="text-sm text-text-muted truncate">
            {user?.email ?? "Signed in"}
          </span>
          {user?.created_at && (
            <span className="text-xs text-text-muted mt-0.5">
              Member since{" "}
              {new Date(user.created_at).toLocaleDateString(undefined, {
                month: "long",
                year: "numeric",
              })}
            </span>
          )}
        </div>
      </div>

      {/* Edit name form */}
      <form
        onSubmit={(e) => void handleSave(e)}
        className="flex flex-col gap-4 p-5 rounded-2xl bg-surface-1 border border-border-gray-1 element-box-shadow"
      >
        <h2 className="text-sm font-medium text-text-primary">Display name</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Input
            label="First name"
            placeholder="First name"
            value={firstName}
            onChange={(e) => setFirstName(e.target.value)}
            required
          />
          <Input
            label="Last name"
            placeholder="Last name"
            value={lastName}
            onChange={(e) => setLastName(e.target.value)}
          />
        </div>
        <div className="flex items-center justify-end gap-2 pt-1">
          <Button
            type="submit"
            variant="brand"
            size="sm"
            isDisabled={saving || !isDirty || !combinedName}
          >
            {saving ? "Saving…" : "Save changes"}
          </Button>
        </div>
      </form>

      {/* Account details */}
      <div className="flex flex-col gap-3 p-5 rounded-2xl bg-surface-1 border border-border-gray-1 element-box-shadow">
        <h2 className="text-sm font-medium text-text-primary">Account</h2>
        <div className="flex items-center justify-between gap-3 py-2 border-b border-border-gray-0">
          <div className="flex flex-col min-w-0">
            <span className="text-xs text-text-muted">Email address</span>
            <span className="text-sm text-text-primary truncate">
              {user?.email ?? "—"}
            </span>
          </div>
          {user?.email && (
            <Button
              variant="ghost"
              size="sm"
              icon={Copy}
              iconSize={15}
              iconColor="muted"
              onClick={() => {
                navigator.clipboard
                  .writeText(user.email!)
                  .then(() => toast.success("Email copied"))
                  .catch(() => toast.error("Failed to copy"));
              }}
            >
              Copy
            </Button>
          )}
        </div>
        <div className="flex items-center justify-between gap-3 pt-1">
          <div className="flex flex-col">
            <span className="text-sm text-text-primary">Sign out of Berrie</span>
            <span className="text-xs text-text-muted">
              Clears your session on this device. Cloud-synced notes remain safe.
            </span>
          </div>
          <Button
            variant="primary"
            size="sm"
            icon={SignOut}
            iconSize={15}
            iconColor="danger"
            onClick={() => void handleSignOut()}
            className="text-danger"
          >
            Sign out
          </Button>
        </div>
      </div>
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
  const [loading, setLoading] = useState(false);
  const [confirmClearAll, setConfirmClearAll] = useState(false);

  const refreshBreakdown = useCallback(async () => {
    setLoading(true);
    try {
      const next = await getStorageBreakdown();
      setBreakdown(next);
    } finally {
      setLoading(false);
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
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="text-xl font-semibold text-text-primary">Storage</h1>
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
          isDisabled={loading}
          onClick={() => void refreshBreakdown()}
        >
          Refresh
        </Button>
      </div>

      {/* Overview card */}
      <div className="flex flex-col gap-4 p-5 rounded-2xl bg-surface-1 border border-border-gray-1 element-box-shadow">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-sm font-medium text-text-primary">Local storage used</span>
          <span className="text-lg font-semibold text-text-primary tabular-nums">
            {loading && !breakdown ? "Calculating…" : formatBytes(totalBytes)}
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
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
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
      <div className="flex flex-col gap-3 p-5 rounded-2xl bg-surface-1 border border-border-gray-1 element-box-shadow">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-medium text-text-primary">Downloaded offline content</h2>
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
                className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl bg-surface-0 border border-border-gray-1"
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
                  className="text-danger"
                >
                  Remove
                </Button>
              </div>
            ))}

            {breakdown?.commentaries.map((c) => (
              <div
                key={`c-${c.id}`}
                className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl bg-surface-0 border border-border-gray-1"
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
                  className="text-danger"
                >
                  Remove
                </Button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Maintenance actions */}
      <div className="flex flex-col gap-3 p-5 rounded-2xl bg-surface-1 border border-border-gray-1 element-box-shadow">
        <h2 className="text-sm font-medium text-text-primary">Maintenance</h2>

        <div className="flex items-center justify-between gap-3 py-2 border-b border-border-gray-0">
          <div className="flex flex-col">
            <span className="text-sm text-text-primary">Clear session reading cache</span>
            <span className="text-xs text-text-muted">
              Clears temporary in-memory chapter caches. Keeps offline downloads and notes intact.
            </span>
          </div>
          <Button variant="primary" size="sm" onClick={clearMemoryCaches}>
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
                Confirm remove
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
              className="text-danger"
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
  const cancelDownload = useResourcesStore((s) => s.cancelDownload);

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
    <div className="flex flex-col gap-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="text-xl font-semibold text-text-primary">Downloads</h1>
          <p className="text-sm text-text-muted">
            Save Bible translations and commentaries on this device for instant, offline study.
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
        <div className="flex flex-col gap-2.5">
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

              const subtitle = progress
                ? progress.phase === "preparing"
                  ? "Preparing chapters…"
                  : progress.phase === "saving"
                    ? "Finalizing offline storage…"
                    : `Downloading… ${progress.percent}% (${progress.completed}/${progress.total} chapters)`
                : meta
                  ? `Downloaded · ${meta.verseCount.toLocaleString()} verses · ${formatBytes(meta.byteSize)}`
                  : `${t.license ?? "Public Domain"} · Cloud only`;

              return (
                <div key={t.id} className="flex flex-col gap-1.5">
                  <div className="flex items-center gap-2">
                    <div className="flex-1 min-w-0">
                      <ResourceCard
                        variant="elevated"
                        abbr={t.abbreviation}
                        title={t.title}
                        subtitle={subtitle}
                        isSelected={activeTranslation?.id === t.id}
                        isLocal={isLocal}
                        onSelect={() => {
                          setActiveTranslation(t);
                          toast.success(`Switched active translation to ${t.abbreviation}`);
                        }}
                        onDownload={() => void downloadTranslation(t.id)}
                        onRemove={() => void removeTranslation(t.id)}
                      />
                    </div>
                    {progress ? (
                      <Button
                        variant="primary"
                        size="sm"
                        icon={XMark}
                        iconSize={14}
                        iconColor="muted"
                        onClick={() => cancelDownload(key)}
                      >
                        Cancel
                      </Button>
                    ) : isLocal ? (
                      <Button
                        variant="ghost"
                        size="sm"
                        icon={Delete}
                        iconSize={14}
                        iconColor="danger"
                        onClick={() => void removeTranslation(t.id)}
                        className="text-danger shrink-0"
                      >
                        Remove
                      </Button>
                    ) : (
                      <Button
                        variant="primary"
                        size="sm"
                        icon={Download}
                        iconSize={14}
                        iconColor="muted"
                        onClick={() => void downloadTranslation(t.id)}
                        className="shrink-0"
                      >
                        Download
                      </Button>
                    )}
                  </div>

                  {progress && (
                    <div className="w-full h-1.5 rounded-full bg-surface-2 overflow-hidden px-0.5">
                      <div
                        className="h-full rounded-full bg-[#3b8af7] transition-all duration-150"
                        style={{ width: `${Math.max(4, progress.percent)}%` }}
                      />
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {tab === "commentaries" && (
        <div className="flex flex-col gap-2.5">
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

              const subtitle = progress
                ? progress.phase === "saving"
                  ? "Saving commentary entries…"
                  : `Downloading… ${progress.percent}% (${progress.completed.toLocaleString()} entries)`
                : meta
                  ? `Downloaded · ${meta.entryCount.toLocaleString()} entries · ${formatBytes(meta.byteSize)}`
                  : `${c.author ?? "Study Commentary"} · Cloud only`;

              return (
                <div key={c.id} className="flex flex-col gap-1.5">
                  <div className="flex items-center gap-2">
                    <div className="flex-1 min-w-0">
                      <ResourceCard
                        variant="elevated"
                        abbr={commentaryAbbr(c.name)}
                        title={c.name}
                        subtitle={subtitle}
                        isSelected={activeCommentaryId === c.id}
                        isLocal={isLocal}
                        onSelect={() => {
                          setActiveCommentary(c.id);
                          toast.success(`Selected ${c.name}`);
                        }}
                        onDownload={() => void downloadCommentary(c.id)}
                        onRemove={() => void removeCommentary(c.id)}
                      />
                    </div>
                    {progress ? (
                      <Button
                        variant="primary"
                        size="sm"
                        icon={XMark}
                        iconSize={14}
                        iconColor="muted"
                        onClick={() => cancelDownload(key)}
                      >
                        Cancel
                      </Button>
                    ) : isLocal ? (
                      <Button
                        variant="ghost"
                        size="sm"
                        icon={Delete}
                        iconSize={14}
                        iconColor="danger"
                        onClick={() => void removeCommentary(c.id)}
                        className="text-danger shrink-0"
                      >
                        Remove
                      </Button>
                    ) : (
                      <Button
                        variant="primary"
                        size="sm"
                        icon={Download}
                        iconSize={14}
                        iconColor="muted"
                        onClick={() => void downloadCommentary(c.id)}
                        className="shrink-0"
                      >
                        Download
                      </Button>
                    )}
                  </div>

                  {progress && (
                    <div className="w-full h-1.5 rounded-full bg-surface-2 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#3b8af7] transition-all duration-150"
                        style={{ width: `${Math.max(4, progress.percent)}%` }}
                      />
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}

// ── Sync Section ─────────────────────────────────────────────────────────────

function SyncSection() {
  const { user } = useCurrentUser();
  const notes = useNotesStore((s) => s.notes);
  const blocksByNote = useNotesStore((s) => s.blocksByNote);
  const isSyncing = useNotesStore((s) => s.isSyncing);
  const lastSyncedAt = useNotesStore((s) => s.lastSyncedAt);
  const syncError = useNotesStore((s) => s.syncError);
  const syncNow = useNotesStore((s) => s.syncNow);

  const [online, setOnline] = useState(
    typeof navigator !== "undefined" ? navigator.onLine : true,
  );

  useEffect(() => {
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  const activeNotesCount = useMemo(
    () => notes.filter((n) => !n.is_deleted).length,
    [notes],
  );
  const totalBlocksCount = useMemo(
    () => Object.values(blocksByNote).reduce((acc, list) => acc + list.length, 0),
    [blocksByNote],
  );

  async function handleSyncNow() {
    const ok = await syncNow();
    if (ok) toast.success("All notes synced with cloud");
    else toast.error("Could not complete cloud sync");
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="text-xl font-semibold text-text-primary">Cloud Sync</h1>
          <p className="text-sm text-text-muted">
            Your notes, verse highlights, and margin notes sync automatically with your account.
          </p>
        </div>

        <Button
          variant="brand"
          size="sm"
          icon={Sync}
          iconSize={15}
          isDisabled={isSyncing || !online}
          onClick={() => void handleSyncNow()}
        >
          {isSyncing ? "Syncing…" : "Sync now"}
        </Button>
      </div>

      {/* Connection status card */}
      <div className="flex flex-col gap-4 p-5 rounded-2xl bg-surface-1 border border-border-gray-1 element-box-shadow">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span
              className={`w-2.5 h-2.5 rounded-full ${
                online ? "bg-success" : "bg-warning"
              }`}
            />
            <span className="text-sm font-medium text-text-primary">
              {online ? "Connected to Berrie Cloud" : "Offline mode"}
            </span>
          </div>
          <span className="text-xs text-text-muted">
            Last synced: {formatRelativeDate(lastSyncedAt)}
          </span>
        </div>

        {syncError && (
          <div className="px-3 py-2 rounded-lg bg-danger-surface text-xs text-danger">
            {syncError}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="flex flex-col gap-0.5 p-3 rounded-xl bg-surface-0 border border-border-gray-1">
            <span className="text-xs text-text-muted">Signed-in account</span>
            <span className="text-sm font-medium text-text-primary truncate">
              {user?.email ?? "—"}
            </span>
          </div>
          <div className="flex flex-col gap-0.5 p-3 rounded-xl bg-surface-0 border border-border-gray-1">
            <span className="text-xs text-text-muted">Synced notes</span>
            <span className="text-sm font-medium text-text-primary tabular-nums">
              {activeNotesCount}
            </span>
          </div>
          <div className="flex flex-col gap-0.5 p-3 rounded-xl bg-surface-0 border border-border-gray-1">
            <span className="text-xs text-text-muted">Note blocks cached</span>
            <span className="text-sm font-medium text-text-primary tabular-nums">
              {totalBlocksCount}
            </span>
          </div>
        </div>
      </div>

      {/* What syncs overview */}
      <div className="flex flex-col gap-3 p-5 rounded-2xl bg-surface-1 border border-border-gray-1 element-box-shadow">
        <h2 className="text-sm font-medium text-text-primary">What stays in sync</h2>
        <div className="flex flex-col gap-2 text-sm text-text-muted">
          <div className="flex items-center gap-2">
            <Icon icon={Check} size={15} color="brand" />
            <span>Study notes, sub-pages, and block content</span>
          </div>
          <div className="flex items-center gap-2">
            <Icon icon={Check} size={15} color="brand" />
            <span>Bible verse highlights and inline margin notes</span>
          </div>
          <div className="flex items-center gap-2">
            <Icon icon={Check} size={15} color="brand" />
            <span>Profile name and account preferences</span>
          </div>
        </div>
      </div>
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
  { keys: "Cmd / Ctrl + B / I / U", action: "Bold, italic, or underline block text" },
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
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-xl font-semibold text-text-primary">Support</h1>
        <p className="text-sm text-text-muted">
          Keyboard shortcuts, diagnostics, and ways to reach the Berrie team.
        </p>
      </div>

      {/* Contact card */}
      <div className="flex flex-col gap-4 p-5 rounded-2xl bg-surface-1 border border-border-gray-1 element-box-shadow">
        <div className="flex flex-col gap-1">
          <h2 className="text-sm font-medium text-text-primary">Need help or found a bug?</h2>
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
      <div className="flex flex-col gap-3 p-5 rounded-2xl bg-surface-1 border border-border-gray-1 element-box-shadow">
        <h2 className="text-sm font-medium text-text-primary">Keyboard shortcuts</h2>
        <div className="flex flex-col divide-y divide-border-gray-0">
          {SHORTCUTS.map((row) => (
            <div
              key={row.keys}
              className="flex items-center justify-between gap-4 py-2.5 text-sm"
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
      <div className="flex items-center justify-between gap-3 p-5 rounded-2xl bg-surface-1 border border-border-gray-1 element-box-shadow">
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
    </div>
  );
}

// ── Settings Shell ───────────────────────────────────────────────────────────

export function Settings() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const openTab = useTabsStore((s) => s.openTab);

  const section = parseSection(searchParams.get("section"));

  function selectSection(next: SettingsSection) {
    setSearchParams({ section: next }, { replace: true });
  }

  async function handleSignOut() {
    await supabase.auth.signOut();
    toast.info("Signed out");
    navigate("/auth", { replace: true });
  }

  return (
    <div className="flex h-full w-full min-h-0 bg-surface-0">
      {/* Left navigation rail */}
      <aside
        aria-label="Settings navigation"
        className="w-60 shrink-0 h-full border-r border-border-gray-1 bg-surface-0 px-3 py-4 flex flex-col justify-between gap-4 overflow-y-auto"
      >
        <div className="flex flex-col gap-4">
          <Button
            variant="ghost"
            size="sm"
            icon={ChevronLeft}
            iconSize={15}
            iconColor="muted"
            onClick={() => navigate("/app")}
            className="self-start"
          >
            Back
          </Button>

          <nav className="flex flex-col gap-1">
            <MenuItem
              icon={Profile}
              label="Profile"
              variant={section === "profile" ? "hovered" : "ghost"}
              onClick={() => selectSection("profile")}
            />
            <MenuItem
              icon={Storage}
              label="Storage"
              variant={section === "storage" ? "hovered" : "ghost"}
              onClick={() => selectSection("storage")}
            />
            <MenuItem
              icon={Download}
              label="Downloads"
              variant={section === "downloads" ? "hovered" : "ghost"}
              onClick={() => selectSection("downloads")}
            />
            <MenuItem
              icon={Sync}
              label="Sync"
              variant={section === "sync" ? "hovered" : "ghost"}
              onClick={() => selectSection("sync")}
            />
            <MenuItem
              icon={Mail}
              label="Support"
              variant={section === "support" ? "hovered" : "ghost"}
              onClick={() => selectSection("support")}
            />
          </nav>
        </div>

        <div className="flex flex-col gap-1 pt-2">
          <MenuDivider />
          <MenuItem
            icon={Bible}
            label="Bible Library"
            onClick={() => {
              openTab({ type: "bible-library", label: "Bible Library", params: {} });
              navigate("/app");
            }}
          />
          <MenuItem
            icon={SignOut}
            label="Sign out"
            danger
            onClick={() => void handleSignOut()}
          />
        </div>
      </aside>

      {/* Main settings content */}
      <main className="flex-1 min-w-0 h-full overflow-y-auto px-6 sm:px-10 py-8">
        <div className="w-full max-w-2xl mx-auto pb-16">
          {section === "profile" && <ProfileSection />}
          {section === "storage" && (
            <StorageSection onGoToDownloads={() => selectSection("downloads")} />
          )}
          {section === "downloads" && <DownloadsSection />}
          {section === "sync" && <SyncSection />}
          {section === "support" && <SupportSection />}
        </div>
      </main>
    </div>
  );
}
