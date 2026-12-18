import { useState } from "react";
import type { FormEvent } from "react";
import { Button } from "@components/primitives";
import { Delete } from "@Icons";
import {
  removeCurrentUserAvatar,
  updateCurrentUserAvatar,
  updateCurrentUserDisplayName,
  useCurrentUser,
} from "@/hooks/useCurrentUser";
import { supabase } from "@/lib/supabase";
import { toast } from "@/lib/toast";
import { SUPPORT_EMAIL } from "../constants";
import {
  ProfileAvatarUploader,
  ProfileDetailRow,
  SettingsCard,
  SettingsGroup,
  SettingsPageHeader,
  SettingsRow,
  SettingsSection,
} from "../components";

export interface ProfileSectionProps {
  onSignOut: () => void;
}

export function ProfileSection({ onSignOut }: ProfileSectionProps) {
  const { user, displayName, avatarUrl } = useCurrentUser();
  const [editingField, setEditingField] = useState<"name" | "email" | null>(
    null,
  );
  const [draftName, setDraftName] = useState(displayName ?? "");
  const [draftEmail, setDraftEmail] = useState(user?.email ?? "");
  const [saving, setSaving] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  async function handleUploadAvatar(file: File) {
    setUploadingAvatar(true);
    try {
      await updateCurrentUserAvatar(file);
      toast.success("Profile photo updated");
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Could not upload your profile photo",
      );
    } finally {
      setUploadingAvatar(false);
    }
  }

  async function handleRemoveAvatar() {
    setUploadingAvatar(true);
    try {
      await removeCurrentUserAvatar();
      toast.info("Profile photo removed");
    } catch {
      toast.error("Could not remove your profile photo");
    } finally {
      setUploadingAvatar(false);
    }
  }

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
        <ProfileAvatarUploader
          avatarUrl={avatarUrl}
          displayName={displayName}
          uploading={uploadingAvatar}
          onUpload={(file) => void handleUploadAvatar(file)}
          onRemove={() => void handleRemoveAvatar()}
        />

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
    </SettingsSection>
  );
}
