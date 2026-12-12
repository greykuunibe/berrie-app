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
import { useCurrentUser } from "@/hooks/useCurrentUser";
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
        "hover:bg-surface-0 transition-colors cursor-pointer select-none shrink-0",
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
  const { user } = useCurrentUser();
  const navigate = useNavigate();

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    toast.info("Signed out");
    onClose();
    navigate("/auth");
  };

  const handleSignIn = () => {
    onClose();
    navigate("/auth");
  };

  return (
    <Menu>
      {user && <MenuItem icon={Profile} label="Profile" onClick={onClose} />}
      <MenuItem icon={Storage} label="Storage" onClick={onClose} />
      <MenuItem icon={Download} label="Downloads" onClick={onClose} />
      <MenuItem icon={Sync} label="Sync" onClick={onClose} />
      <MenuItem icon={Mail} label="Support" onClick={onClose} />
      <MenuItem icon={Bible} label="Bible" onClick={onClose} />
      <MenuDivider />
      {user ? (
        <MenuItem icon={SignOut} label="Sign out" onClick={handleSignOut} danger />
      ) : (
        <MenuItem icon={Profile} label="Sign in" onClick={handleSignIn} />
      )}
    </Menu>
  );
}

export function ProfilePill() {
  const [open, setOpen] = useState(false);
  const { user } = useCurrentUser();

  const initials = user?.email ? user.email.slice(0, 2).toUpperCase() : undefined;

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
