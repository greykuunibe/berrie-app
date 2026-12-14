import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Icon } from "@components/primitives/Icons";
import {
  Profile,
  Storage,
  Sync,
  Mail,
  Bible,
  SignOut,
  ChevronDown,
  Download,
} from "@Icons";
import { useUserInitials } from "@/hooks/useCurrentUser";
import { useTabsStore } from "@/stores/tabs.store";
import { useNotesStore } from "@/stores/notes.store";
import { useUIStore, type SettingsDialogSection } from "@/stores/ui.store";
import { Menu, MenuDivider } from "@components/primitives/Menu";
import { MenuItem } from "@components/primitives/MenuItem";
import { supabase } from "@/lib/supabase";
import { toast } from "@/lib/toast";

export interface ProfileIconButtonProps {
  open?: boolean;
  initials?: string;
  avatarUrl?: string | null;
  onClick?: () => void;
  className?: string;
}

/**
 * Figma `Profile Icon` (64×40 pill with 32×32 circular avatar + rotating chevron).
 * Variants: `open={false}` (ProfileMenuClose) and `open={true}` (ProfileMenuOpen).
 */
export function ProfileIconButton({
  open = false,
  initials,
  avatarUrl,
  onClick,
  className,
}: ProfileIconButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-expanded={open}
      aria-label="Account menu"
      className={[
        "inline-flex items-center justify-between h-10 w-16 pl-1 pr-2 rounded-full",
        "bg-surface-1 border border-border-gray-1 element-box-shadow",
        "hover:bg-surface-2 transition-colors cursor-pointer select-none shrink-0",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <span className="flex items-center justify-center w-8 h-8 rounded-full bg-surface-2 overflow-hidden shrink-0">
        {avatarUrl ? (
          <img src={avatarUrl} alt="" className="w-full h-full object-cover" />
        ) : initials ? (
          <span className="text-xs font-medium text-text-primary leading-none">
            {initials}
          </span>
        ) : (
          <Icon icon={Profile} size={16} color="muted" />
        )}
      </span>
      <span
        className={`inline-flex items-center justify-center transition-transform duration-200 ${
          open ? "rotate-180" : "rotate-0"
        }`}
      >
        <Icon icon={ChevronDown} size={16} color="muted" />
      </span>
    </button>
  );
}

function ProfileMenu({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate();
  const openTab = useTabsStore((s) => s.openTab);
  const openSettingsDialog = useUIStore((s) => s.openSettingsDialog);
  const isSyncing = useNotesStore((s) => s.isSyncing);
  const syncNow = useNotesStore((s) => s.syncNow);
  const [spinning, setSpinning] = useState(false);

  const isSyncActive = isSyncing || spinning;

  const openSettings = (section: SettingsDialogSection) => {
    onClose();
    openSettingsDialog(section);
  };

  const openBibleLibrary = () => {
    openTab({ type: "bible-library", label: "Bible Library", params: {} });
    onClose();
  };

  const handleSync = async () => {
    if (isSyncActive) return;
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      toast.error("You're offline. Connect to the internet to sync.");
      return;
    }

    setSpinning(true);
    const minSpin = new Promise((r) => setTimeout(r, 550));
    const [ok] = await Promise.all([syncNow(), minSpin]);
    setSpinning(false);

    if (ok) {
      toast.success("Synced with cloud");
      onClose();
    } else {
      toast.error("Could not complete cloud sync");
    }
  };

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    toast.info("Signed out");
    onClose();
    navigate("/auth", { replace: true });
  };

  return (
    <Menu>
      <MenuItem icon={Profile} label="Profile" onClick={() => openSettings("profile")} />
      <MenuItem icon={Storage} label="Storage" onClick={() => openSettings("storage")} />
      <MenuItem icon={Download} label="Downloads" onClick={() => openSettings("downloads")} />
      <MenuItem
        icon={Sync}
        iconClassName={isSyncActive ? "animate-spin" : undefined}
        label={isSyncActive ? "Syncing…" : "Sync"}
        disabled={isSyncActive}
        onClick={() => void handleSync()}
      />
      <MenuItem icon={Mail} label="Support" onClick={() => openSettings("support")} />
      <MenuItem icon={Bible} label="Bible" onClick={openBibleLibrary} />
      <MenuDivider />
      <MenuItem icon={SignOut} label="Sign out" onClick={() => void handleSignOut()} danger />
    </Menu>
  );
}

export function ProfilePill() {
  const [open, setOpen] = useState(false);
  const initials = useUserInitials();

  return (
    <div className="relative">
      {open && <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />}

      <ProfileIconButton
        open={open}
        initials={initials}
        onClick={() => setOpen((v) => !v)}
      />

      {open && (
        <div className="absolute right-0 top-[calc(100%+6px)] z-50">
          <ProfileMenu onClose={() => setOpen(false)} />
        </div>
      )}
    </div>
  );
}
