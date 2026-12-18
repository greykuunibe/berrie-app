import { isTauri } from "@tauri-apps/api/core";
import {
  useSettingsStore,
  type DefaultPage,
  type StartupBehavior,
} from "@/stores/settings.store";
import {
  SettingsGroup,
  SettingsPageHeader,
  SettingsSection,
  SettingsSelectRow,
} from "../components";

const STARTUP_BEHAVIOR_OPTIONS: Array<{
  value: StartupBehavior;
  label: string;
}> = [
  { value: "continue", label: "Continue where you left off" },
  { value: "default", label: "My default page" },
];

const DEFAULT_PAGE_OPTIONS: Array<{
  value: DefaultPage;
  label: string;
}> = [
  { value: "last-visited", label: "Last visited" },
  { value: "recents", label: "Recents" },
  { value: "notes", label: "Notes" },
  { value: "bible", label: "Bible" },
];

export function DesktopAppSection() {
  const startupBehavior = useSettingsStore((state) => state.startupBehavior);
  const setStartupBehavior = useSettingsStore(
    (state) => state.setStartupBehavior,
  );
  const defaultPage = useSettingsStore((state) => state.defaultPage);
  const setDefaultPage = useSettingsStore((state) => state.setDefaultPage);

  return (
    <SettingsSection header={<SettingsPageHeader title="Desktop App" />}>
      <SettingsGroup label="Startup">
        <SettingsSelectRow
          title="On startup"
          description="Continue where you left off or open your default page."
          value={startupBehavior}
          options={STARTUP_BEHAVIOR_OPTIONS}
          onChange={(value) => setStartupBehavior(value as StartupBehavior)}
        />
        <SettingsSelectRow
          title="Default page"
          description="Choose the page used when startup behavior is set to My default page."
          value={defaultPage}
          options={DEFAULT_PAGE_OPTIONS}
          onChange={(value) => setDefaultPage(value as DefaultPage)}
        />
        {!isTauri() && (
          <p className="py-3 text-xs text-text-muted">
            These startup options apply when using the Berrie desktop app.
          </p>
        )}
      </SettingsGroup>
    </SettingsSection>
  );
}
