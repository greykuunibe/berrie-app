import { useCallback, useEffect, useState } from "react";
import { Button, EmptyState } from "@components/primitives";
import { Delete, Download, Sync } from "@Icons";
import { useResourcesStore } from "@/stores/resources.store";
import {
  formatBytes,
  getStorageBreakdown,
  type StorageBreakdown,
} from "@/lib/offline.service";
import { commentaryAbbr } from "../constants";
import {
  SettingsCard,
  SettingsDownloadedRow,
  SettingsPageHeader,
  SettingsRow,
  SettingsSection,
  SettingsStatCard,
} from "../components";

export interface StorageSectionProps {
  onGoToDownloads: () => void;
}

export function StorageSection({ onGoToDownloads }: StorageSectionProps) {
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
    totalBytes > 0
      ? Math.max(part > 0 ? 4 : 0, Math.round((part / totalBytes) * 100))
      : 0;

  return (
    <SettingsSection>
      <SettingsPageHeader
        title="Storage & Downloads"
        description="Inspect offline Bible data, notes cache, and free up device space."
        action={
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
        }
      />

      {/* Overview card */}
      <SettingsCard className="gap-3.5">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-sm font-medium text-text-primary">
            Local storage used
          </span>
          <span className="text-base font-semibold text-text-primary tabular-nums">
            {!breakdown ? "Calculating…" : formatBytes(totalBytes)}
          </span>
        </div>

        {/* Segmented usage bar */}
        <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-surface-2">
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
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          <SettingsStatCard
            label="Bible translations"
            value={formatBytes(breakdown?.translationsBytes ?? 0)}
            dotClassName="bg-[#3b8af7]"
          />
          <SettingsStatCard
            label="Commentaries"
            value={formatBytes(breakdown?.commentariesBytes ?? 0)}
            dotClassName="bg-success"
          />
          <SettingsStatCard
            label="Notes & preferences"
            value={formatBytes(
              (breakdown?.notesLocalStorageBytes ?? 0) +
                (breakdown?.otherLocalStorageBytes ?? 0),
            )}
            dotClassName="bg-warning"
          />
        </div>

        {breakdown?.quotaBytes && (
          <p className="text-xs text-text-muted">
            Device storage quota available: {formatBytes(breakdown.quotaBytes)}
          </p>
        )}
      </SettingsCard>

      {/* Downloaded items list */}
      <SettingsCard
        title="Downloaded offline content"
        headerAction={
          <Button variant="ghost" size="sm" onClick={onGoToDownloads}>
            Manage downloads
          </Button>
        }
      >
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
              <SettingsDownloadedRow
                key={`t-${t.id}`}
                abbr={t.abbreviation}
                title={t.title}
                subtitle={`${t.verseCount.toLocaleString()} verses · ${formatBytes(t.byteSize)}`}
                onRemove={() => void removeTranslation(t.id)}
              />
            ))}

            {breakdown?.commentaries.map((c) => (
              <SettingsDownloadedRow
                key={`c-${c.id}`}
                abbr={commentaryAbbr(c.name)}
                title={c.name}
                subtitle={`${c.entryCount.toLocaleString()} entries · ${formatBytes(c.byteSize)}`}
                mutedAbbr
                onRemove={() => void removeCommentary(c.id)}
              />
            ))}
          </div>
        )}
      </SettingsCard>

      {/* Maintenance actions */}
      <SettingsCard title="Maintenance">
        <div className="divide-y divide-border-gray-0">
          <SettingsRow
            density="compact"
            title="Clear session reading cache"
            description="Clears temporary in-memory chapter caches. Keeps offline downloads and notes intact."
            action={
              <Button variant="primary" size="sm" onClick={clearMemoryCaches}>
                Clear cache
              </Button>
            }
          />
          <SettingsRow
            density="compact"
            title="Remove all offline downloads"
            description="Deletes all locally stored Bible translations and commentaries. Your notes are not affected."
            action={
              confirmClearAll ? (
                <div className="flex items-center gap-2">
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
                  className="text-danger"
                >
                  Remove all
                </Button>
              )
            }
          />
        </div>
      </SettingsCard>
    </SettingsSection>
  );
}
