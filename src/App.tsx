import { lazy, Suspense, useState, useEffect } from "react";
import { createHashRouter, RouterProvider, Navigate } from "react-router-dom";
import { AppLayout } from "@components/shell/AppLayout";
import { Auth } from "@/pages/Auth";
import { RouteError } from "@/pages/RouteError";
import { ErrorBoundary } from "@components/primitives/ErrorBoundary";
import { supabase } from "@/lib/supabase";

const Search = lazy(() => import("@/pages/Search").then((m) => ({ default: m.Search })));
const Settings = lazy(() => import("@/pages/Settings").then((m) => ({ default: m.Settings })));
const UILibrary = lazy(() => import("@/pages/UILibrary").then((m) => ({ default: m.UILibrary })));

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

const router = createHashRouter([
  {
    path: "/ui-library",
    element: (
      <Suspense fallback={<RouteSpinner />}>
        <UILibrary />
      </Suspense>
    ),
    errorElement: <RouteError />,
  },
  { path: "/auth", element: <Auth />, errorElement: <RouteError /> },
  { path: "/", element: <Launcher />, errorElement: <RouteError /> },
  {
    path: "/app",
    element: <AppLayout />,
    errorElement: <RouteError />,
    children: [
      {
        path: "search",
        element: (
          <Suspense fallback={<RouteSpinner />}>
            <Search />
          </Suspense>
        ),
      },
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
]);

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
