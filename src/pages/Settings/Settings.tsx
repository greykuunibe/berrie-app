import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "motion/react";
import { Button } from "@components/primitives";
import { XMark } from "@Icons";
import { useUIStore, type SettingsDialogSection } from "@/stores/ui.store";
import { supabase } from "@/lib/supabase";
import { toast } from "@/lib/toast";
import { SettingsSidebar } from "./components";
import {
  AboutSection,
  AppearanceSection,
  DesktopAppSection,
  DownloadsSection,
  InputOptionsSection,
  NotificationsSection,
  PasswordSection,
  ProfileSection,
  StorageSection,
  SupportSection,
} from "./sections";

export function SettingsDialog() {
  const open = useUIStore((s) => s.settingsDialogOpen);
  const section = useUIStore((s) => s.settingsDialogSection);
  const openSettingsDialog = useUIStore((s) => s.openSettingsDialog);
  const closeSettingsDialog = useUIStore((s) => s.closeSettingsDialog);
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState("");

  const selectedSection = section === "downloads" ? "storage" : section;

  async function handleSignOut() {
    const { error } = await supabase.auth.signOut();
    if (error) {
      toast.error("Could not log out. Please try again.");
      return;
    }
    toast.info("Signed out");
    closeSettingsDialog();
    navigate("/auth", { replace: true });
  }

  function handleSidebarSelect(nextSection: SettingsDialogSection) {
    if (nextSection === "logout") {
      void handleSignOut();
      return;
    }
    openSettingsDialog(nextSection);
  }

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        closeSettingsDialog();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [closeSettingsDialog, open]);

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="Settings"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          onClick={closeSettingsDialog}
          className="fixed inset-0 z-1000 flex items-center justify-center bg-black/25 px-70 py-20"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 8 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="relative flex h-full w-full overflow-hidden rounded-2xl border border-border-gray-1 bg-surface-1 element-box-shadow"
          >
            {/* Close button */}
            <div className="absolute top-4 right-4 z-10">
              <Button
                variant="secondary"
                size="sm"
                icon={XMark}
                iconButton
                iconSize={16}
                iconColor="muted"
                aria-label="Close settings"
                onClick={closeSettingsDialog}
                className="h-8! w-8!"
              />
            </div>

            {/* Settings navigation */}
            <SettingsSidebar
              selectedSection={selectedSection}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              onSelectSection={handleSidebarSelect}
            />

            {/* Section content */}
            <div className="h-full w-full min-w-0 flex-1 overflow-y-auto p-4">
              {section === "profile" && (
                <ProfileSection onSignOut={() => void handleSignOut()} />
              )}
              {section === "password" && <PasswordSection />}
              {section === "appearance" && <AppearanceSection />}
              {section === "input-options" && <InputOptionsSection />}
              {section === "desktop-app" && <DesktopAppSection />}
              {section === "notifications" && <NotificationsSection />}
              {section === "storage" && (
                <StorageSection
                  onGoToDownloads={() => openSettingsDialog("downloads")}
                />
              )}
              {section === "downloads" && <DownloadsSection />}
              {section === "support" && <SupportSection />}
              {section === "about" && <AboutSection />}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
