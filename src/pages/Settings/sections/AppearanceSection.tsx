import { useSettingsStore } from "@/stores/settings.store";
import { useUIStore } from "@/stores/ui.store";
import {
  SettingsGroup,
  SettingsPageHeader,
  SettingsRow,
  SettingsSection,
  SettingsSwitchRow,
  ThemeChoice,
} from "../components";

export function AppearanceSection() {
  const theme = useUIStore((state) => state.theme);
  const setTheme = useUIStore((state) => state.setTheme);
  const highContrast = useSettingsStore((state) => state.highContrast);
  const setHighContrast = useSettingsStore((state) => state.setHighContrast);

  return (
    <SettingsSection header={<SettingsPageHeader title="Appearance" />}>
      <SettingsGroup label="Appearance">
        <div className="py-4">
          <SettingsRow
            title="Theme"
            description="Use the system setting or choose a theme."
            className="mb-3 py-0"
          />
          <div className="grid grid-cols-1 gap-3 rounded-2xl bg-surface-2 p-3 sm:grid-cols-3 sm:gap-4 sm:p-4">
            <ThemeChoice
              value="system"
              label="System"
              selected={theme === "system"}
              onClick={() => setTheme("system")}
            />
            <ThemeChoice
              value="light"
              label="Light"
              selected={theme === "light"}
              onClick={() => setTheme("light")}
            />
            <ThemeChoice
              value="dark"
              label="Dark"
              selected={theme === "dark"}
              onClick={() => setTheme("dark")}
            />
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
    </SettingsSection>
  );
}
