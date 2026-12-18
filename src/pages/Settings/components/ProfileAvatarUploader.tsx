import { useRef, useState } from "react";
import type { ChangeEvent, DragEvent } from "react";
import { Button, Icon } from "@components/primitives";
import { Camera, Delete, Loader } from "@Icons";

export interface ProfileAvatarUploaderProps {
  avatarUrl: string | null;
  displayName?: string | null;
  uploading?: boolean;
  onUpload: (file: File) => void;
  onRemove?: () => void;
}

export function ProfileAvatarUploader({
  avatarUrl,
  displayName,
  uploading = false,
  onUpload,
  onRemove,
}: ProfileAvatarUploaderProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  function handleFileSelected(file: File | undefined) {
    if (!file || uploading) return;
    onUpload(file);
  }

  function handleInputChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    // Reset input value so selecting the same file again still triggers onChange
    event.target.value = "";
    handleFileSelected(file);
  }

  function handleDragOver(event: DragEvent<HTMLButtonElement>) {
    event.preventDefault();
    if (!uploading) setDragging(true);
  }

  function handleDragLeave() {
    setDragging(false);
  }

  function handleDrop(event: DragEvent<HTMLButtonElement>) {
    event.preventDefault();
    setDragging(false);
    handleFileSelected(event.dataTransfer.files?.[0]);
  }

  return (
    <div className="flex shrink-0 flex-col items-center gap-2">
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        tabIndex={-1}
        aria-hidden="true"
        onChange={handleInputChange}
        className="sr-only"
      />

      <button
        type="button"
        disabled={uploading}
        onClick={() => inputRef.current?.click()}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        aria-label={avatarUrl ? "Change profile photo" : "Upload profile photo"}
        className={`group relative flex h-32 w-32 cursor-pointer items-center justify-center overflow-hidden rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-brand disabled:cursor-wait sm:h-40 sm:w-40 ${
          avatarUrl
            ? `border bg-surface-1 ${
                dragging ? "border-border-brand" : "border-border-gray-2"
              }`
            : `border-2 border-dashed ${
                dragging
                  ? "border-border-brand bg-surface-2"
                  : "border-border-gray-2 bg-surface-1 hover:border-border-brand hover:bg-surface-0"
              }`
        }`}
      >
        {avatarUrl ? (
          <>
            <img
              src={avatarUrl}
              alt={displayName || "Profile photo"}
              className="h-full w-full object-cover"
            />
            <span className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-black/45 text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
              <Icon icon={Camera} size={22} color="inverse" />
              <span className="text-xs font-medium">Change photo</span>
            </span>
          </>
        ) : (
          <span className="flex flex-col items-center justify-center gap-1.5 px-3 text-center">
            <Icon icon={Camera} size={24} color="muted" />
            <span className="text-xs font-medium text-text-muted">
              {dragging ? "Drop photo" : "Upload photo"}
            </span>
          </span>
        )}

        {uploading && (
          <span className="absolute inset-0 flex items-center justify-center bg-black/40">
            <Icon
              icon={Loader}
              size={24}
              color="inverse"
              className="animate-spin"
            />
          </span>
        )}
      </button>

      {avatarUrl && onRemove && (
        <Button
          variant="ghost"
          size="sm"
          icon={Delete}
          iconSize={14}
          iconColor="danger"
          isDisabled={uploading}
          onClick={onRemove}
          className="text-danger"
        >
          Remove photo
        </Button>
      )}
    </div>
  );
}
