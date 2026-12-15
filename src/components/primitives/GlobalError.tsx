import {
  AlertTriangle,
  LockKeyhole,
  SearchX,
  ServerCrash,
  ShieldAlert,
  WifiOff,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@components/primitives/Button";

export type GlobalErrorCode =
  | "connection"
  | "not-found"
  | "unauthorized"
  | "forbidden"
  | "server"
  | "unexpected";

export interface GlobalErrorAction {
  label: string;
  onClick: () => void;
  variant?: "primary" | "secondary" | "ghost";
}

export interface GlobalErrorProps {
  code: GlobalErrorCode;
  message?: string;
  details?: string;
  actions?: GlobalErrorAction[];
  className?: string;
}

const ERROR_PRESENTATION: Record<
  GlobalErrorCode,
  { icon: LucideIcon; title: string; message: string }
> = {
  connection: {
    icon: WifiOff,
    title: "Connection failed",
    message: "Check your internet connection and try again.",
  },
  "not-found": {
    icon: SearchX,
    title: "Page not found",
    message: "This page may have moved or no longer exists.",
  },
  unauthorized: {
    icon: LockKeyhole,
    title: "Sign in required",
    message: "Sign in to access this content.",
  },
  forbidden: {
    icon: ShieldAlert,
    title: "Access denied",
    message: "You don’t have permission to view this content.",
  },
  server: {
    icon: ServerCrash,
    title: "Service unavailable",
    message: "The service couldn’t complete your request. Try again shortly.",
  },
  unexpected: {
    icon: AlertTriangle,
    title: "Something went wrong",
    message: "An unexpected error occurred. Try again.",
  },
};

export function GlobalError({
  code,
  message,
  details,
  actions = [],
  className = "",
}: GlobalErrorProps) {
  const presentation = ERROR_PRESENTATION[code];
  const ErrorIcon = presentation.icon;

  return (
    <div
      role="alert"
      className={`flex min-h-70 w-full flex-col items-center justify-center gap-2 bg-surface-0 p-8 text-center ${className}`}
    >
      <div className="flex items-center justify-center gap-2">
        <ErrorIcon size={25} aria-hidden="true" />
        <h1 className="text-base font-medium text-text-primary">
          {presentation.title}
        </h1>
      </div>

      <div className="flex max-w-sm flex-col items-center gap-2">
        <p className="text-sm leading-5 text-text-muted">
          {message ?? presentation.message}
        </p>
        {details && (
          <details className="mt-1 max-w-full text-left">
            <summary className="cursor-pointer text-xs text-text-muted hover:text-text-primary">
              Error details
            </summary>
            <pre className="mt-2 max-h-32 overflow-auto whitespace-pre-wrap wrap-break-word rounded-lg bg-surface-2 p-3 text-xs text-text-muted">
              {details}
            </pre>
          </details>
        )}
      </div>

      {actions.length > 0 && (
        <div className="flex flex-wrap items-center justify-center gap-2">
          {actions.map((action, index) => (
            <Button
              key={`${action.label}-${index}`}
              variant={action.variant ?? "primary"}
              size="sm"
              onClick={action.onClick}
            >
              {action.label}
            </Button>
          ))}
        </div>
      )}
    </div>
  );
}
