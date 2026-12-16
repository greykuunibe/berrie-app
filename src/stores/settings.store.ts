import { create } from "zustand";
import { persist } from "zustand/middleware";

export type StartupBehavior = "continue" | "default";
export type DefaultPage = "last-visited" | "recents" | "notes" | "bible";
export type SpellcheckerLanguage = "en-US" | "en-GB" | "en-AU";

interface SettingsStore {
  highContrast: boolean;
  enterToNewLine: boolean;
  spellcheckerLanguage: SpellcheckerLanguage;
  startupBehavior: StartupBehavior;
  defaultPage: DefaultPage;
  activityInAppNotifications: boolean;
  emailNotifications: boolean;
  announcementsNotifications: boolean;

  setHighContrast: (value: boolean) => void;
  setEnterToNewLine: (value: boolean) => void;
  setSpellcheckerLanguage: (value: SpellcheckerLanguage) => void;
  setStartupBehavior: (value: StartupBehavior) => void;
  setDefaultPage: (value: DefaultPage) => void;
  setActivityInAppNotifications: (value: boolean) => void;
  setEmailNotifications: (value: boolean) => void;
  setAnnouncementsNotifications: (value: boolean) => void;
}

export const useSettingsStore = create<SettingsStore>()(
  persist(
    (set) => ({
      highContrast: false,
      enterToNewLine: false,
      spellcheckerLanguage: "en-US",
      startupBehavior: "continue",
      defaultPage: "recents",
      activityInAppNotifications: true,
      emailNotifications: false,
      announcementsNotifications: true,

      setHighContrast: (highContrast) => set({ highContrast }),
      setEnterToNewLine: (enterToNewLine) => set({ enterToNewLine }),
      setSpellcheckerLanguage: (spellcheckerLanguage) => set({ spellcheckerLanguage }),
      setStartupBehavior: (startupBehavior) => set({ startupBehavior }),
      setDefaultPage: (defaultPage) => set({ defaultPage }),
      setActivityInAppNotifications: (activityInAppNotifications) =>
        set({ activityInAppNotifications }),
      setEmailNotifications: (emailNotifications) => set({ emailNotifications }),
      setAnnouncementsNotifications: (announcementsNotifications) =>
        set({ announcementsNotifications }),
    }),
    {
      name: "berrie-settings-preferences-v1",
      partialize: (state) => ({
        highContrast: state.highContrast,
        enterToNewLine: state.enterToNewLine,
        spellcheckerLanguage: state.spellcheckerLanguage,
        startupBehavior: state.startupBehavior,
        defaultPage: state.defaultPage,
        activityInAppNotifications: state.activityInAppNotifications,
        emailNotifications: state.emailNotifications,
        announcementsNotifications: state.announcementsNotifications,
      }),
    },
  ),
);
