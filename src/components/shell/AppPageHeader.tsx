import type { ReactNode } from "react";
import { ToggleGroup } from "@components/primitives";
import { Grid, UnorderedList } from "@Icons";

export type AppPageView = "grid" | "list";

interface AppPageHeaderProps {
  title: string;
  view: AppPageView;
  onViewChange: (view: AppPageView) => void;
  controls?: ReactNode;
  viewAfterControls?: boolean;
}

export function AppPageHeader({
  title,
  view,
  onViewChange,
  controls,
  viewAfterControls = false,
}: AppPageHeaderProps) {
  const viewToggle = (
    <div className="shrink-0">
      <ToggleGroup
        variant="toggle"
        ariaLabel={`${title} view`}
        iconOnly
        value={view}
        onChange={(value) => onViewChange(value as AppPageView)}
        options={[
          { label: "Grid view", value: "grid", icon: Grid },
          { label: "List view", value: "list", icon: UnorderedList },
        ]}
      />
    </div>
  );

  return (
    <div className="mb-6 flex w-full flex-wrap items-center justify-between gap-4">
      <h1 className="text-[28px] font-medium leading-9 tracking-tight text-text-primary">
        {title}
      </h1>
      <div className="ml-auto flex min-w-0 flex-wrap items-center justify-end gap-3">
        {viewAfterControls ? <>{controls}{viewToggle}</> : <>{viewToggle}{controls}</>}
      </div>
    </div>
  );
}
