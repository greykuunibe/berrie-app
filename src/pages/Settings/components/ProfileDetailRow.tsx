import type { FormEvent } from "react";
import { Button, Input } from "@components/primitives";
import { Edit } from "@Icons";

export interface ProfileDetailRowProps {
  label: string;
  description: string;
  value: string;
  inputType?: "text" | "email";
  editing: boolean;
  draft: string;
  saving: boolean;
  onEdit: () => void;
  onCancel: () => void;
  onDraftChange: (value: string) => void;
  onSave: (event: FormEvent<HTMLFormElement>) => void;
}

export function ProfileDetailRow({
  label,
  description,
  value,
  inputType = "text",
  editing,
  draft,
  saving,
  onEdit,
  onCancel,
  onDraftChange,
  onSave,
}: ProfileDetailRowProps) {
  if (editing) {
    return (
      <form onSubmit={onSave} className="flex flex-col gap-3 py-4">
        <Input
          label={label}
          type={inputType}
          value={draft}
          onChange={(event) => onDraftChange(event.target.value)}
          autoComplete={inputType === "email" ? "email" : "name"}
          required
        />
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" size="sm" onClick={onCancel}>
            Cancel
          </Button>
          <Button type="submit" variant="brand" size="sm" isDisabled={saving}>
            {saving ? "Saving…" : "Save"}
          </Button>
        </div>
      </form>
    );
  }

  return (
    <div className="flex items-center gap-4 py-4">
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="text-sm font-medium text-text-muted">{label}</span>
        <span className="truncate text-base text-text-primary">
          {value || "—"}
        </span>
        <span className="text-sm text-text-muted">{description}</span>
      </div>
      <Button
        variant="ghost"
        size="sm"
        icon={Edit}
        iconButton
        iconSize={16}
        iconColor="muted"
        aria-label={`Edit ${label.toLowerCase()}`}
        onClick={onEdit}
      />
    </div>
  );
}
