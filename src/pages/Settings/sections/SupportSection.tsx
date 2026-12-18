import { isTauri } from "@tauri-apps/api/core";
import { Button } from "@components/primitives";
import { Copy, Delete, Mail } from "@Icons";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { useBibleStore } from "@/stores/bible.store";
import { useResourcesStore } from "@/stores/resources.store";
import { toast } from "@/lib/toast";
import { APP_VERSION, SUPPORT_EMAIL } from "../constants";
import {
  SettingsCard,
  SettingsGroup,
  SettingsPageHeader,
  SettingsRow,
  SettingsSection,
} from "../components";

const SHORTCUTS: Array<{ keys: string; action: string }> = [
  { keys: "/", action: "Open block command menu in Notes" },
  { keys: "@matthew:1:4", action: "Insert an inline Bible VerseCard" },
  { keys: "Tab / →", action: "Accept inline verse suggestion" },
  { keys: "Cmd / Ctrl + Z", action: "Undo note edit" },
  { keys: "Cmd / Ctrl + Shift + Z", action: "Redo note edit" },
  {
    keys: "Cmd / Ctrl + B / I / U",
    action: "Format selected text or the whole block",
  },
];

function DeleteAccountPanel() {
  const { user } = useCurrentUser();

  return (
    <SettingsGroup heading="Danger Zone">
      <SettingsCard surface="subtle">
        <SettingsRow
          density="compact"
          tone="danger"
          title="Delete my account"
          description="Contact support to request permanent account and data deletion."
          className="flex-col items-start gap-4 py-0 sm:flex-row sm:items-center"
          action={
            <Button
              variant="primary"
              size="sm"
              icon={Delete}
              iconSize={15}
              iconColor="danger"
              className="text-danger"
              onClick={() => {
                const subject = encodeURIComponent(
                  "Request to delete my Berrie account",
                );
                const body = encodeURIComponent(
                  `Account email: ${user?.email ?? ""}`,
                );
                window.location.href = `mailto:${SUPPORT_EMAIL}?subject=${subject}&body=${body}`;
              }}
            >
              Contact support
            </Button>
          }
        />
      </SettingsCard>
    </SettingsGroup>
  );
}

export function SupportSection() {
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
    <SettingsSection>
      <SettingsPageHeader
        title="Support"
        description="Keyboard shortcuts, diagnostics, and ways to reach the Berrie team."
      />

      {/* Contact card */}
      <SettingsCard
        title="Need help or found a bug?"
        description={
          <>
            Email us anytime at{" "}
            <span className="font-medium text-text-primary">
              {SUPPORT_EMAIL}
            </span>{" "}
            and include your diagnostics snippet for faster troubleshooting.
          </>
        }
        className="gap-3.5"
      >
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
      </SettingsCard>

      {/* Keyboard shortcuts */}
      <SettingsCard title="Keyboard shortcuts" className="gap-2.5">
        <div className="flex flex-col divide-y divide-border-gray-0">
          {SHORTCUTS.map((row) => (
            <SettingsRow
              key={row.keys}
              density="compact"
              title={<span className="font-normal text-text-muted">{row.action}</span>}
              action={
                <kbd className="rounded-md border border-border-gray-1 bg-surface-0 px-2 py-0.5 font-mono text-xs text-text-primary">
                  {row.keys}
                </kbd>
              }
            />
          ))}
        </div>
      </SettingsCard>

      {/* App diagnostics */}
      <SettingsCard>
        <SettingsRow
          density="compact"
          title={`Berrie v${APP_VERSION} · ${platform}`}
          description={`${localTranslationIds.length} offline Bibles · ${localCommentaryIds.length} offline commentaries`}
          className="py-0"
          action={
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
          }
        />
      </SettingsCard>

      <DeleteAccountPanel />
    </SettingsSection>
  );
}
