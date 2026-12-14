import { useEffect, useRef, useState, type Ref } from "react";
import { useNavigate } from "react-router-dom";
import { Icon } from "@components/primitives/Icons";
import { Button } from "@components/primitives";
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
  buttonRef?: Ref<HTMLButtonElement>;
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
  buttonRef,
  onClick,
  className,
}: ProfileIconButtonProps) {
  return (
    <button
      ref={buttonRef}
      type="button"
      onClick={onClick}
      aria-expanded={open}
      aria-label="Account menu"
      className={[
        "inline-flex items-center justify-between h-10 w-16 pl-1 pr-2 rounded-full",
        "bg-surface-1 border border-border-gray-1 element-box-shadow",
        "cursor-pointer select-none shrink-0",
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

function ProfileMenu({
  onClose,
  onRequestSignOut,
}: {
  onClose: () => void;
  onRequestSignOut: () => void;
}) {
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
      <MenuItem
        icon={SignOut}
        label="Sign out"
        onClick={() => {
          onClose();
          onRequestSignOut();
        }}
        danger
      />
    </Menu>
  );
}

export function ProfilePill() {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [confirmSignOut, setConfirmSignOut] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const confirmDialogRef = useRef<HTMLDialogElement>(null);
  const profileButtonRef = useRef<HTMLButtonElement>(null);
  const initials = useUserInitials();

  useEffect(() => {
    const dialog = confirmDialogRef.current;
    if (!dialog) return;

    if (confirmSignOut && !dialog.open) dialog.showModal();
    else if (!confirmSignOut && dialog.open) dialog.close();
  }, [confirmSignOut]);

  const handleSignOut = async () => {
    setSigningOut(true);
    const { error } = await supabase.auth.signOut();
    setSigningOut(false);

    if (error) {
      toast.error(error.message);
      return;
    }

    setConfirmSignOut(false);
    toast.info("Signed out");
    navigate("/auth", { replace: true });
  };

  return (
    <div className="relative">
      {open && <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />}

      <ProfileIconButton
        buttonRef={profileButtonRef}
        open={open}
        initials={initials}
        onClick={() => setOpen((v) => !v)}
      />

      {open && (
        <div className="absolute right-0 top-[calc(100%+6px)] z-50">
          <ProfileMenu
            onClose={() => setOpen(false)}
            onRequestSignOut={() => {
              setOpen(false);
              setConfirmSignOut(true);
            }}
          />
        </div>
      )}

      <dialog
        ref={confirmDialogRef}
        aria-labelledby="sign-out-title"
        aria-describedby="sign-out-description"
        onClose={() => {
          setConfirmSignOut(false);
          profileButtonRef.current?.focus();
        }}
        onCancel={(event) => {
          if (signingOut) event.preventDefault();
        }}
        className="m-auto w-96 max-w-[calc(100vw-2rem)] rounded-2xl border border-border-gray-1 bg-surface-0 p-5 text-text-primary element-box-shadow backdrop:bg-black/25 backdrop:backdrop-blur-[2px]"
      >
        <h2 id="sign-out-title" className="text-base font-semibold">
          Sign out?
        </h2>
        <p id="sign-out-description" className="mt-2 text-sm text-text-muted">
          You’ll need to sign in again to access your account.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Button
            variant="ghost"
            size="sm"
            autoFocus
            isDisabled={signingOut}
            onClick={() => setConfirmSignOut(false)}
          >
            Cancel
          </Button>
          <Button
            variant="primary"
            size="sm"
            isDisabled={signingOut}
            className="text-danger"
            onClick={() => void handleSignOut()}
          >
            {signingOut ? "Signing out…" : "Sign out"}
          </Button>
        </div>
      </dialog>
    </div>
  );
}
