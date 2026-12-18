import { useState } from "react";
import type { FormEvent } from "react";
import { Icon } from "@components/primitives";
import { Profile } from "@Icons";
import {
  updateCurrentUserDisplayName,
  useCurrentUser,
  useUserInitials,
} from "@/hooks/useCurrentUser";
import { supabase } from "@/lib/supabase";
import { toast } from "@/lib/toast";
import {
  ProfileDetailRow,
  SettingsCard,
  SettingsPageHeader,
  SettingsSection,
} from "../components";

export interface ProfileSectionProps {
  onSignOut: () => void;
}

export function ProfileSection({ onSignOut }: ProfileSectionProps) {
  const { user, displayName } = useCurrentUser();
  const initials = useUserInitials();
  const [editingField, setEditingField] = useState<"name" | "email" | null>(
    null,
  );
  const [draftName, setDraftName] = useState(displayName ?? "");
  const [draftEmail, setDraftEmail] = useState(user?.email ?? "");
  const [saving, setSaving] = useState(false);

  const avatarUrl =
    typeof user?.user_metadata?.avatar_url === "string"
      ? user.user_metadata.avatar_url
      : typeof user?.user_metadata?.picture === "string"
        ? user.user_metadata.picture
        : null;

  function editField(field: "name" | "email") {
    setDraftName(displayName ?? "");
    setDraftEmail(user?.email ?? "");
    setEditingField(field);
  }

  async function handleSaveField(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editingField) return;
    setSaving(true);
    try {
      if (editingField === "name") {
        const name = draftName.trim();
        if (!name) {
          toast.error("Please enter your name");
          return;
        }
        await updateCurrentUserDisplayName(name);
        toast.success("Profile updated");
      } else {
        const email = draftEmail.trim();
        if (!email) {
          toast.error("Please enter your email address");
          return;
        }
        const { error } = await supabase.auth.updateUser({ email });
        if (error) {
          toast.error(error.message || "Could not update your email address");
          return;
        }
        toast.info("Check your email to confirm the address change");
      }
      setEditingField(null);
    } catch {
      toast.error("Could not update your profile. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <SettingsSection>
      <SettingsPageHeader
        title="My Account"
        description="Manage your profile and account details."
      />

      <SettingsCard
        surface="subtle"
        className="flex-col items-center gap-5 p-5 sm:flex-row sm:items-start sm:gap-6 sm:p-6"
      >
        <div className="flex h-32 w-32 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border-gray-2 bg-surface-1 text-2xl font-semibold text-text-primary sm:h-40 sm:w-40">
          {avatarUrl ? (
            <img
              src={avatarUrl}
              alt={displayName || "Profile photo"}
              className="h-full w-full object-cover"
            />
          ) : initials ? (
            <span>{initials}</span>
          ) : (
            <Icon icon={Profile} size={40} color="muted" />
          )}
        </div>

        <div className="min-w-0 flex-1 divide-y divide-border-gray-1">
          <ProfileDetailRow
            label="Name"
            description="Your name is visible on documents you share with others."
            value={displayName || "Berrie Reader"}
            editing={editingField === "name"}
            draft={draftName}
            saving={saving}
            onEdit={() => editField("name")}
            onCancel={() => setEditingField(null)}
            onDraftChange={setDraftName}
            onSave={(event) => void handleSaveField(event)}
          />
          <ProfileDetailRow
            label="Email"
            description="Your email address is used to sign in to this account."
            value={user?.email ?? ""}
            inputType="email"
            editing={editingField === "email"}
            draft={draftEmail}
            saving={saving}
            onEdit={() => editField("email")}
            onCancel={() => setEditingField(null)}
            onDraftChange={setDraftEmail}
            onSave={(event) => void handleSaveField(event)}
          />
        </div>
      </SettingsCard>

      <button
        type="button"
        onClick={onSignOut}
        className="w-full rounded-xl bg-surface-2 px-4 py-3 text-left text-sm font-medium text-text-brand transition-colors hover:bg-surface-3"
      >
        Sign Out
      </button>
    </SettingsSection>
  );
}
