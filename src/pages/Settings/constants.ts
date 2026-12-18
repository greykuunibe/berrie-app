import {
  Mail,
  Profile,
  Search,
  Settings as SettingsIcon,
  SignOut,
  Storage,
  System,
} from "@Icons";
import type { SettingsDialogSection } from "@/stores/ui.store";

export const APP_VERSION = "1.0.0";
export const SUPPORT_EMAIL = "support@berrie.app";

export type SettingsSidebarIcon = typeof Profile;

export interface SettingsSidebarItem {
  section: SettingsDialogSection;
  label: string;
  icon?: SettingsSidebarIcon;
}

export interface SettingsSidebarGroup {
  label: string;
  items: SettingsSidebarItem[];
}

export const SIDEBAR_GROUPS: SettingsSidebarGroup[] = [
  {
    label: "Account",
    items: [
      { section: "profile", label: "Profile", icon: Profile },
      { section: "password", label: "Password", icon: SettingsIcon },
      { section: "support", label: "Support", icon: Mail },
      { section: "logout", label: "Log out", icon: SignOut },
    ],
  },
  {
    label: "Preferences",
    items: [
      { section: "appearance", label: "Appearance", icon: SettingsIcon },
      { section: "input-options", label: "Input Options", icon: Search },
      { section: "desktop-app", label: "Desktop App", icon: System },
    ],
  },
  {
    label: "",
    items: [
      { section: "notifications", label: "Notifications", icon: Mail },
      { section: "storage", label: "Storage & Downloads", icon: Storage },
    ],
  },
];

export function commentaryAbbr(name: string): string {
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
