import { useEffect, useState } from "react";
import { EmptyState, ResourceCard, ToggleGroup } from "@components/primitives";
import { Bible, Cloud } from "@Icons";
import { useBibleStore } from "@/stores/bible.store";
import { useResourcesStore } from "@/stores/resources.store";
import { formatBytes } from "@/lib/offline.service";
import { toast } from "@/lib/toast";
import { commentaryAbbr } from "../constants";
import { SettingsPageHeader, SettingsSection } from "../components";

export function DownloadsSection() {
  const [tab, setTab] = useState<"translations" | "commentaries">(
    "translations",
  );

  const translations = useBibleStore((s) => s.translations);
  const activeTranslation = useBibleStore((s) => s.activeTranslation);
  const setActiveTranslation = useBibleStore((s) => s.setActiveTranslation);
  const loadTranslations = useBibleStore((s) => s.loadTranslations);

  const commentaries = useResourcesStore((s) => s.commentaries);
  const activeCommentaryId = useResourcesStore((s) => s.activeCommentaryId);
  const setActiveCommentary = useResourcesStore((s) => s.setActiveCommentary);
  const loadCommentaries = useResourcesStore((s) => s.loadCommentaries);
  const hydrateOfflineDownloads = useResourcesStore(
    (s) => s.hydrateOfflineDownloads,
  );
  const localTranslationIds = useResourcesStore((s) => s.localTranslationIds);
  const localCommentaryIds = useResourcesStore((s) => s.localCommentaryIds);
  const downloadedTranslations = useResourcesStore(
    (s) => s.downloadedTranslations,
  );
  const downloadedCommentaries = useResourcesStore(
    (s) => s.downloadedCommentaries,
  );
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
    <SettingsSection>
      <SettingsPageHeader
        title="Downloads"
        description="Save Bible translations and commentaries on this device for offline study."
        action={
          <ToggleGroup
            value={tab}
            onChange={(v) => setTab(v as "translations" | "commentaries")}
            options={[
              { label: "Bibles", value: "translations" },
              { label: "Commentaries", value: "commentaries" },
            ]}
          />
        }
      />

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
                    toast.success(
                      `Switched active translation to ${t.abbreviation}`,
                    );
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
    </SettingsSection>
  );
}
