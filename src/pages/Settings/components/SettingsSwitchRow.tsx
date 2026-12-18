import { SettingsRow } from "./SettingsRow";

export interface SettingsSwitchRowProps {
  title: string;
  description?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  badge?: string;
}

export function SettingsSwitchRow({
  title,
  description,
  checked,
  onChange,
  badge,
}: SettingsSwitchRowProps) {
  return (
    <SettingsRow
      title={title}
      description={description}
      badge={badge}
      action={
        <button
          type="button"
          role="switch"
          aria-checked={checked}
          aria-label={title}
          onClick={() => onChange(!checked)}
          className={`relative h-6 w-11 rounded-full p-1 transition-colors ${
            checked ? "bg-brand" : "bg-surface-3"
          }`}
        >
          <span
            className={`block h-4 w-4 rounded-full bg-white shadow-sm transition-transform ${
              checked ? "translate-x-5" : "translate-x-0"
            }`}
          />
        </button>
      }
    />
  );
}
