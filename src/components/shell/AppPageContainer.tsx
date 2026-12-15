import type { ReactNode } from "react";
import { FooterBlur } from "@components/primitives";

interface AppPageContainerProps {
  children: ReactNode;
  fullBleed?: boolean;
  scrollable?: boolean;
  showFooterBlur?: boolean;
}

export function AppPageContainer({
  children,
  fullBleed = false,
  scrollable = true,
  showFooterBlur = true,
}: AppPageContainerProps) {
  return (
    <div className="relative min-h-0 min-w-0 bg-surface-0">
      {showFooterBlur && <FooterBlur surface={1} />}
      <div className={`h-full min-h-0 ${scrollable ? "overflow-y-auto" : "overflow-hidden"}`}>
        <div className={fullBleed ? "h-full" : "min-h-full py-6 px-6"}>
          {children}
        </div>
      </div>
    </div>
  );
}
