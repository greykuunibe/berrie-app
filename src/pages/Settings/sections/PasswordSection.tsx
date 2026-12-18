import { useState } from "react";
import type { FormEvent } from "react";
import { Button, Input } from "@components/primitives";
import { supabase } from "@/lib/supabase";
import { toast } from "@/lib/toast";
import {
  SettingsGroup,
  SettingsPageHeader,
  SettingsSection,
} from "../components";

export function PasswordSection() {
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (password.length < 8) {
      toast.error("Use at least 8 characters for your password");
      return;
    }
    if (password !== confirmation) {
      toast.error("The passwords do not match");
      return;
    }

    setSaving(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) {
        toast.error(error.message || "Could not set your password");
        return;
      }
      setPassword("");
      setConfirmation("");
      toast.success("Password updated");
    } catch {
      toast.error("Could not set your password");
    } finally {
      setSaving(false);
    }
  }

  return (
    <SettingsSection>
      <SettingsPageHeader title="Password" />
      <SettingsGroup label="Set up password">
        <form
          onSubmit={(event) => void handleSubmit(event)}
          className="flex max-w-xl flex-col gap-4 py-5"
        >
          <Input
            label="New password"
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
          />
          <Input
            label="Confirm password"
            type="password"
            autoComplete="new-password"
            value={confirmation}
            onChange={(event) => setConfirmation(event.target.value)}
            required
          />
          <div className="flex justify-end">
            <Button type="submit" variant="brand" size="sm" isDisabled={saving}>
              {saving ? "Saving…" : "Set password"}
            </Button>
          </div>
        </form>
      </SettingsGroup>
    </SettingsSection>
  );
}
