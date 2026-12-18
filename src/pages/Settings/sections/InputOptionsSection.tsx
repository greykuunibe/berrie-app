import {
  useSettingsStore,
  type SpellcheckerLanguage,
} from "@/stores/settings.store";
import {
  SettingsGroup,
  SettingsPageHeader,
  SettingsSection,
  SettingsSelectRow,
  SettingsSwitchRow,
} from "../components";

const SPELLCHECKER_LANGUAGE_OPTIONS: Array<{
  value: SpellcheckerLanguage;
  label: string;
}> = [
  { value: "en-US", label: "English (United States)" },
  { value: "en-GB", label: "English (United Kingdom)" },
  { value: "en-AU", label: "English (Australia)" },
];

export function InputOptionsSection() {
  const enterToNewLine = useSettingsStore((state) => state.enterToNewLine);
  const setEnterToNewLine = useSettingsStore(
    (state) => state.setEnterToNewLine,
  );
  const spellcheckerLanguage = useSettingsStore(
    (state) => state.spellcheckerLanguage,
  );
  const setSpellcheckerLanguage = useSettingsStore(
    (state) => state.setSpellcheckerLanguage,
  );

  return (
    <SettingsSection header={<SettingsPageHeader title="Input Options" />}>
      <SettingsGroup label="Typing">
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
          options={SPELLCHECKER_LANGUAGE_OPTIONS}
          onChange={(value) =>
            setSpellcheckerLanguage(value as SpellcheckerLanguage)
          }
        />
      </SettingsGroup>
    </SettingsSection>
  );
}
