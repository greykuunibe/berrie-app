import { useSyncExternalStore } from "react";
import { supabase } from "@/lib/supabase";
import type { User } from "@supabase/supabase-js";

// Module-level cache — shared across all consumers, survives re-renders
let _user: User | null = null;
let _displayName: string | null = null;
let _loadedProfileUserId: string | null = null;
const _listeners = new Set<() => void>();

// Stable snapshot object — only replaced when data actually changes.
let _snapshot: { user: User | null; displayName: string | null } = {
  user: _user,
  displayName: _displayName,
};

function notify() {
  _snapshot = { user: _user, displayName: _displayName };
  _listeners.forEach((fn) => fn());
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
  _user = nextUser;

  if (!nextUser) {
    _displayName = null;
    _loadedProfileUserId = null;
    notify();
    return;
  }

  if (userChanged) {
    _displayName = null;
    _loadedProfileUserId = null;
    // Notify immediately so consumers don't wait for user_profiles to know auth state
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

const serverSnapshot = { user: null, displayName: null };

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
