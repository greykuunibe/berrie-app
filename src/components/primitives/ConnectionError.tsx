import { GlobalError } from "./GlobalError";

export interface ConnectionErrorProps {
  onRetry?: () => void;
  message?: string;
}

export function ConnectionError({ onRetry, message }: ConnectionErrorProps) {
  return (
    <GlobalError
      code="connection"
      message={message}
      className="h-full py-16"
      actions={onRetry ? [{ label: "Retry", onClick: onRetry }] : []}
    />
  );
}
