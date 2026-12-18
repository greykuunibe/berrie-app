import { isTauri } from "@tauri-apps/api/core";
import { APP_VERSION, SUPPORT_EMAIL } from "../constants";
import {
  SettingsGroup,
  SettingsPageHeader,
  SettingsRow,
  SettingsSection,
} from "../components";

export function AboutSection() {
  const platform = isTauri() ? "Desktop app" : "Web app";

  return (
    <SettingsSection header={<SettingsPageHeader title="About" />}>
      <SettingsGroup label="Berrie">
        <SettingsRow
          title="Berrie"
          description="Bible reading and note taking."
          action={
            <span className="text-sm text-text-muted">
              Version {APP_VERSION}
            </span>
          }
        />
        <SettingsRow
          title="Platform"
          action={<span className="text-sm text-text-muted">{platform}</span>}
        />
        <SettingsRow
          title="Support"
          action={
            <a
              className="text-sm text-text-brand hover:underline"
              href={`mailto:${SUPPORT_EMAIL}`}
            >
              {SUPPORT_EMAIL}
            </a>
          }
        />
      </SettingsGroup>
    </SettingsSection>
  );
}
