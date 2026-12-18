import { useSyncExternalStore } from "react";
import { supabase } from "@/lib/supabase";
import type { User } from "@supabase/supabase-js";

const AVATAR_STORAGE_PREFIX = "berrie:avatar:";
const AVATAR_REMOVED_SENTINEL = "__none__";
const MAX_AVATAR_RAW_BYTES = 10 * 1024 * 1024; // 10 MB
const AVATAR_TARGET_PX = 256;

// Module-level cache — shared across all consumers, survives re-renders
let _user: User | null = null;
let _displayName: string | null = null;
let _avatarUrl: string | null = null;
let _loadedProfileUserId: string | null = null;
const _listeners = new Set<() => void>();

// Stable snapshot object — only replaced when data actually changes.
let _snapshot: {
  user: User | null;
  displayName: string | null;
  avatarUrl: string | null;
} = {
  user: _user,
  displayName: _displayName,
  avatarUrl: _avatarUrl,
};

function notify() {
  _snapshot = {
    user: _user,
    displayName: _displayName,
    avatarUrl: _avatarUrl,
  };
  _listeners.forEach((fn) => fn());
}

function readStoredAvatar(userId: string): string | null {
  try {
    return window.localStorage.getItem(`${AVATAR_STORAGE_PREFIX}${userId}`);
  } catch {
    return null;
  }
}

function writeStoredAvatar(userId: string, value: string | null): void {
  try {
    const key = `${AVATAR_STORAGE_PREFIX}${userId}`;
    if (value === null) {
      window.localStorage.removeItem(key);
    } else {
      window.localStorage.setItem(key, value);
    }
  } catch {
    // Ignore storage quota / private-browsing failures
  }
}

function getMetadataAvatarUrl(user: User | null): string | null {
  if (!user) return null;
  if (
    typeof user.user_metadata?.avatar_url === "string" &&
    user.user_metadata.avatar_url.length > 0
  ) {
    return user.user_metadata.avatar_url;
  }
  if (
    typeof user.user_metadata?.picture === "string" &&
    user.user_metadata.picture.length > 0
  ) {
    return user.user_metadata.picture;
  }
  return null;
}

function resolveAvatarUrl(user: User | null): string | null {
  if (!user) return null;
  const stored = readStoredAvatar(user.id);
  if (stored === AVATAR_REMOVED_SENTINEL) return null;
  if (stored) return stored;
  return getMetadataAvatarUrl(user);
}

async function loadDisplayName(userId: string) {
  if (_loadedProfileUserId === userId) return;
  _loadedProfileUserId = userId;
  try {
    const { data, error } = await supabase
      .from("user_profiles")
      .select("full_name")
      .eq("id", userId)
      .maybeSingle();

    // Guard against stale response if user signed out or switched mid-flight
    if (_user?.id !== userId) return;
    if (error) {
      _loadedProfileUserId = null;
      return;
    }

    const nextName = data?.full_name ?? null;
    if (nextName !== _displayName) {
      _displayName = nextName;
      notify();
    }
  } catch {
    if (_loadedProfileUserId === userId) _loadedProfileUserId = null;
  }
}

// Single auth listener (onAuthStateChange emits INITIAL_SESSION immediately in supabase-js v2)
// avoiding the duplicate getSession() + onAuthStateChange startup user_profiles query.
supabase.auth.onAuthStateChange((_, session) => {
  const nextUser = session?.user ?? null;
  const userChanged = _user?.id !== nextUser?.id;
  const nextAvatar = resolveAvatarUrl(nextUser);
  const avatarChanged = nextAvatar !== _avatarUrl;
  _user = nextUser;
  _avatarUrl = nextAvatar;

  if (!nextUser) {
    _displayName = null;
    _avatarUrl = null;
    _loadedProfileUserId = null;
    notify();
    return;
  }

  if (userChanged) {
    _displayName = null;
    _loadedProfileUserId = null;
    // Notify immediately so consumers don't wait for user_profiles to know auth state
    notify();
  } else if (avatarChanged) {
    notify();
  }

  void loadDisplayName(nextUser.id);
});

function subscribe(callback: () => void) {
  _listeners.add(callback);
  return () => {
    _listeners.delete(callback);
  };
}

function getSnapshot() {
  return _snapshot;
}

const serverSnapshot = { user: null, displayName: null, avatarUrl: null };

export function useCurrentUser() {
  return useSyncExternalStore(subscribe, getSnapshot, () => serverSnapshot);
}

/** Updates the signed-in user's full_name in Supabase and refreshes all listeners immediately. */
export async function updateCurrentUserDisplayName(fullName: string): Promise<void> {
  const trimmed = fullName.trim();
  const { data: { session } } = await supabase.auth.getSession();
  const user = session?.user;
  if (!user) throw new Error("Not signed in");

  const { error } = await supabase
    .from("user_profiles")
    .upsert({ id: user.id, full_name: trimmed });
  if (error) throw error;

  _displayName = trimmed || null;
  _loadedProfileUserId = user.id;
  notify();
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error("Could not read image file"));
    };
    reader.onerror = () => reject(new Error("Could not read image file"));
    reader.readAsDataURL(file);
  });
}

async function prepareAvatarImage(
  file: File,
): Promise<{ dataUrl: string; blob: Blob; contentType: string; ext: string }> {
  const rawDataUrl = await readFileAsDataUrl(file);

  // Resize and center-crop to a square 256×256 JPEG so avatars stay lightweight
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const element = new Image();
      element.onload = () => resolve(element);
      element.onerror = () => reject(new Error("Invalid image"));
      element.src = rawDataUrl;
    });

    const canvas = document.createElement("canvas");
    canvas.width = AVATAR_TARGET_PX;
    canvas.height = AVATAR_TARGET_PX;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas unavailable");

    const side = Math.min(img.naturalWidth || img.width, img.naturalHeight || img.height);
    const sx = Math.max(0, ((img.naturalWidth || img.width) - side) / 2);
    const sy = Math.max(0, ((img.naturalHeight || img.height) - side) / 2);
    ctx.drawImage(img, sx, sy, side, side, 0, 0, AVATAR_TARGET_PX, AVATAR_TARGET_PX);

    const contentType = "image/jpeg";
    const dataUrl = canvas.toDataURL(contentType, 0.86);
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (result) => (result ? resolve(result) : reject(new Error("Blob encoding failed"))),
        contentType,
        0.86,
      );
    });

    return { dataUrl, blob, contentType, ext: "jpg" };
  } catch {
    return {
      dataUrl: rawDataUrl,
      blob: file,
      contentType: file.type || "image/png",
      ext: file.type.split("/")[1]?.replace(/[^a-z0-9]/gi, "") || "png",
    };
  }
}

/**
 * Processes and saves a user-uploaded profile image.
 * Uploads to Supabase Storage (`avatars` bucket) when available so it syncs across devices,
 * and falls back cleanly to compressed local persistence when offline or without a bucket.
 */
export async function updateCurrentUserAvatar(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) {
    throw new Error("Please select an image file");
  }
  if (file.size > MAX_AVATAR_RAW_BYTES) {
    throw new Error("Image must be smaller than 10 MB");
  }

  const { data: { session } } = await supabase.auth.getSession();
  const user = session?.user ?? _user;
  if (!user) throw new Error("Not signed in");

  const { dataUrl, blob, contentType, ext } = await prepareAvatarImage(file);
  let resolvedUrl = dataUrl;

  try {
    const storagePath = `${user.id}/avatar.${ext}`;
    const { error: uploadError } = await supabase.storage
      .from("avatars")
      .upload(storagePath, blob, { upsert: true, contentType });

    if (!uploadError) {
      const { data: publicData } = supabase.storage
        .from("avatars")
        .getPublicUrl(storagePath);
      if (publicData?.publicUrl) {
        const versionedUrl = `${publicData.publicUrl}?t=${Date.now()}`;
        const { error: metaError } = await supabase.auth.updateUser({
          data: { avatar_url: versionedUrl },
        });
        if (!metaError) {
          resolvedUrl = versionedUrl;
        }
      }
    }
  } catch {
    // Fall back to local compressed data URL when Storage bucket is unavailable or offline
  }

  writeStoredAvatar(user.id, resolvedUrl);
  _avatarUrl = resolvedUrl;
  notify();
  return resolvedUrl;
}

/** Clears the current user's profile image locally and in Supabase user metadata. */
export async function removeCurrentUserAvatar(): Promise<void> {
  const { data: { session } } = await supabase.auth.getSession();
  const user = session?.user ?? _user;
  if (!user) throw new Error("Not signed in");

  const hasOAuthPicture =
    typeof user.user_metadata?.picture === "string" &&
    user.user_metadata.picture.length > 0;
  writeStoredAvatar(user.id, hasOAuthPicture ? AVATAR_REMOVED_SENTINEL : null);

  _avatarUrl = null;
  notify();

  try {
    if (user.user_metadata?.avatar_url) {
      await supabase.auth.updateUser({ data: { avatar_url: null } });
    }
  } catch {
    // Keep local removal even if offline
  }
}

/** First letter of first name, falls back to email initial, then "?" */
export function useUserInitial(): string {
  const { displayName, user } = useCurrentUser();
  if (displayName) return displayName.charAt(0).toUpperCase();
  if (user?.email) return user.email.charAt(0).toUpperCase();
  return "?";
}

/** Up to 2-letter initials from display name (e.g. "John Doe" -> "JD") or email prefix. */
export function useUserInitials(): string | undefined {
  const { displayName, user } = useCurrentUser();
  if (displayName) {
    const parts = displayName.trim().split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
    }
    if (parts[0]) return parts[0].slice(0, 2).toUpperCase();
  }
  if (user?.email) return user.email.slice(0, 2).toUpperCase();
  return undefined;
}
