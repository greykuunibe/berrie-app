import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "motion/react";
import { isTauri } from "@tauri-apps/api/core";
import {
  Button,
  EmptyState,
  Icon,
  Input,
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
import { useUIStore, type SettingsDialogSection } from "@/stores/ui.store";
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

// ── Profile Section ──────────────────────────────────────────────────────────

function ProfileSection({ onClose }: { onClose: () => void }) {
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
    onClose();
    navigate("/auth", { replace: true });
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-0.5">
        <h2 className="text-lg font-semibold text-text-primary">Profile</h2>
        <p className="text-sm text-text-muted">
          Manage your personal details and account session.
        </p>
      </div>

      {/* Identity summary */}
      <div className="flex items-center gap-4 p-4 rounded-2xl bg-surface-1 border border-border-gray-1 element-box-shadow">
        <div className="flex items-center justify-center w-12 h-12 rounded-full bg-surface-2 border border-border-gray-1 shrink-0">
          {initials ? (
            <span className="text-base font-semibold text-text-primary">{initials}</span>
          ) : (
            <Icon icon={Profile} size={20} color="muted" />
          )}
        </div>
        <div className="flex flex-col min-w-0 flex-1">
          <span className="text-sm font-medium text-text-primary truncate">
            {displayName || "Berrie Reader"}
          </span>
          <span className="text-xs text-text-muted truncate">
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
        className="flex flex-col gap-4 p-4 rounded-2xl bg-surface-1 border border-border-gray-1 element-box-shadow"
      >
        <h3 className="text-sm font-medium text-text-primary">Display name</h3>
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
        <div className="flex items-center justify-end gap-2">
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
      <div className="flex flex-col gap-3 p-4 rounded-2xl bg-surface-1 border border-border-gray-1 element-box-shadow">
        <h3 className="text-sm font-medium text-text-primary">Account</h3>
        <div className="flex items-center justify-between gap-3 py-1.5 border-b border-border-gray-0">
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
            className="text-danger shrink-0"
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
          <h2 className="text-lg font-semibold text-text-primary">Storage</h2>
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
          <h2 className="text-lg font-semibold text-text-primary">Downloads</h2>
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
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-0.5">
        <h2 className="text-lg font-semibold text-text-primary">Support</h2>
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
    </div>
  );
}

// ── Settings Modal Dialog ────────────────────────────────────────────────────

const SIDEBAR_ITEMS: Array<{
  section: SettingsDialogSection;
  label: string;
  icon: typeof Profile;
}> = [
  { section: "profile", label: "Profile", icon: Profile },
  { section: "storage", label: "Storage", icon: Storage },
  { section: "downloads", label: "Downloads", icon: Download },
  { section: "support", label: "Support", icon: Mail },
];

export function SettingsDialog() {
  const open = useUIStore((s) => s.settingsDialogOpen);
  const section = useUIStore((s) => s.settingsDialogSection);
  const openSettingsDialog = useUIStore((s) => s.openSettingsDialog);
  const closeSettingsDialog = useUIStore((s) => s.closeSettingsDialog);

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
          className="fixed inset-0 z-1000 flex items-center justify-center p-4 bg-black/25 backdrop-blur-[2px]"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 8 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="relative flex w-[820px] max-w-[94vw] h-[580px] max-h-[86vh] rounded-2xl bg-surface-0 border border-border-gray-1 element-box-shadow overflow-hidden"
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

            {/* Clean sidebar: Profile, Storage, Downloads, Support only */}
            <aside
              aria-label="Settings sections"
              className="w-52 shrink-0 h-full border-r border-border-gray-1 bg-surface-0 px-3 py-4 flex flex-col gap-3 overflow-y-auto"
            >
              <span className="px-1.5 text-xs font-medium uppercase tracking-wider text-text-muted">
                Settings
              </span>
              <nav className="flex flex-col gap-1">
                {SIDEBAR_ITEMS.map((item) => (
                  <MenuItem
                    key={item.section}
                    icon={item.icon}
                    label={item.label}
                    variant={section === item.section ? "hovered" : "ghost"}
                    onClick={() => openSettingsDialog(item.section)}
                  />
                ))}
              </nav>
            </aside>

            {/* Section content */}
            <div className="flex-1 min-w-0 h-full overflow-y-auto px-6 py-6 pr-12">
              {section === "profile" && (
                <ProfileSection onClose={closeSettingsDialog} />
              )}
              {section === "storage" && (
                <StorageSection
                  onGoToDownloads={() => openSettingsDialog("downloads")}
                />
              )}
              {section === "downloads" && <DownloadsSection />}
              {section === "support" && <SupportSection />}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
