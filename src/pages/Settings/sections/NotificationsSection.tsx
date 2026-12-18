import { useSettingsStore } from "@/stores/settings.store";
import {
  SettingsGroup,
  SettingsPageHeader,
  SettingsSection,
  SettingsSwitchRow,
} from "../components";

export function NotificationsSection() {
  const activity = useSettingsStore(
    (state) => state.activityInAppNotifications,
  );
  const setActivity = useSettingsStore(
    (state) => state.setActivityInAppNotifications,
  );
  const email = useSettingsStore((state) => state.emailNotifications);
  const setEmail = useSettingsStore((state) => state.setEmailNotifications);
  const announcements = useSettingsStore(
    (state) => state.announcementsNotifications,
  );
  const setAnnouncements = useSettingsStore(
    (state) => state.setAnnouncementsNotifications,
  );

  return (
    <SettingsSection header={<SettingsPageHeader title="Notifications" />}>
      <SettingsGroup label="Notifications">
        <SettingsSwitchRow
          title="Activity in app"
          description="Show activity and collaboration updates inside Berrie."
          checked={activity}
          onChange={setActivity}
        />
        <SettingsSwitchRow
          title="Send email notifications"
          description="Receive important account and activity updates by email."
          checked={email}
          onChange={setEmail}
        />
        <SettingsSwitchRow
          title="Announcements and updates"
          description="Hear about new features and product updates."
          checked={announcements}
          onChange={setAnnouncements}
        />
      </SettingsGroup>
    </SettingsSection>
  );
}
