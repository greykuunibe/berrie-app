import { useRouteError, isRouteErrorResponse, useNavigate } from "react-router-dom";
import { GlobalError, type GlobalErrorCode } from "@components/primitives";

export function RouteError() {
  const error = useRouteError();
  const navigate = useNavigate();

  let code: GlobalErrorCode = "unexpected";
  let details: string | undefined;
  if (isRouteErrorResponse(error)) {
    if (error.status === 404) code = "not-found";
    else if (error.status === 401) code = "unauthorized";
    else if (error.status === 403) code = "forbidden";
    else if (error.status >= 500) code = "server";
  } else if (error instanceof Error) {
    details = error.message;
  }

  return (
    <GlobalError
      code={code}
      className="h-full"
      details={details}
      actions={[
        { label: "Go back", onClick: () => navigate(-1) },
        { label: "Home", onClick: () => navigate("/app"), variant: "ghost" },
      ]}
    />
  );
}
