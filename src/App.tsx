import { lazy, Suspense, useState, useEffect, type ReactNode } from "react";
import { createHashRouter, RouterProvider, Navigate, type RouteObject } from "react-router-dom";
import { AppLayout } from "@components/shell/AppLayout";
import { Auth } from "@/pages/Auth";
import { RouteError } from "@/pages/RouteError";
import { ErrorBoundary } from "@components/primitives/ErrorBoundary";
import { supabase } from "@/lib/supabase";

const Settings = lazy(() => import("@/pages/Settings").then((m) => ({ default: m.Settings })));
const UILibrary = import.meta.env.DEV
  ? lazy(() => import("@/pages/UILibrary").then((m) => ({ default: m.UILibrary })))
  : null;

function RouteSpinner() {
  return (
    <>
      <style>{`@keyframes _spin { to { transform: rotate(360deg); } }`}</style>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "100vh", backgroundColor: "var(--color-surface-0)" }}>
        <div style={{ width: 24, height: 24, borderRadius: "50%", border: "2px solid var(--color-border-gray-2)", borderTopColor: "var(--color-brand)", animation: "_spin 0.7s linear infinite" }} />
      </div>
    </>
  );
}

function Launcher() {
  const [destination, setDestination] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    supabase.auth
      .getSession()
      .then(({ data: { session } }) => {
        if (active) setDestination(session ? "/app" : "/auth");
      })
      .catch(() => {
        if (active) setDestination("/auth");
      });
    return () => {
      active = false;
    };
  }, []);

  if (!destination) return <RouteSpinner />;
  return <Navigate to={destination} replace />;
}

/**
 * Auth gate for `/app` and all child routes — guest mode is disabled;
 * every user must hold an active Supabase session.
 */
function RequireAuth({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<"checking" | "authed" | "unauthed">("checking");

  useEffect(() => {
    let active = true;
    supabase.auth
      .getSession()
      .then(({ data: { session } }) => {
        if (active) setStatus(session ? "authed" : "unauthed");
      })
      .catch(() => {
        if (active) setStatus("unauthed");
      });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (active) setStatus(session ? "authed" : "unauthed");
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  if (status === "checking") return <RouteSpinner />;
  if (status === "unauthed") return <Navigate to="/auth" replace />;
  return <>{children}</>;
}

const routes: RouteObject[] = [
  ...(import.meta.env.DEV && UILibrary
    ? [
        {
          path: "/ui-library",
          element: (
            <Suspense fallback={<RouteSpinner />}>
              <UILibrary />
            </Suspense>
          ),
          errorElement: <RouteError />,
        },
      ]
    : []),
  { path: "/auth", element: <Auth />, errorElement: <RouteError /> },
  { path: "/", element: <Launcher />, errorElement: <RouteError /> },
  {
    path: "/app",
    element: (
      <RequireAuth>
        <AppLayout />
      </RequireAuth>
    ),
    errorElement: <RouteError />,
    children: [
      {
        path: "settings",
        element: (
          <Suspense fallback={<RouteSpinner />}>
            <Settings />
          </Suspense>
        ),
      },
    ],
  },
  { path: "*", element: <Navigate to="/" replace /> },
];

const router = createHashRouter(routes);

function App() {
  useEffect(() => {
    function blockBrowserReload(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && (e.key === "r" || e.key === "R")) e.preventDefault();
      if (e.key === "F5") e.preventDefault();
    }
    window.addEventListener("keydown", blockBrowserReload);
    return () => window.removeEventListener("keydown", blockBrowserReload);
  }, []);

  return (
    <ErrorBoundary>
      <RouterProvider router={router} />
    </ErrorBoundary>
  );
}

export default App;
