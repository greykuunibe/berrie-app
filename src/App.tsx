import { useState, useEffect } from "react";
import { createHashRouter, RouterProvider, Navigate } from "react-router-dom";
import { AppLayout } from "@components/shell/AppLayout";
import { Search } from "@/pages/Search";
import { Settings } from "@/pages/Settings";
import { UILibrary } from "@/pages/UILibrary";
import { Auth } from "@/pages/Auth";
import { RouteError } from "@/pages/RouteError";
import { ErrorBoundary } from "@components/primitives/ErrorBoundary";
import { supabase } from "@/lib/supabase";

function Launcher() {
  const [destination, setDestination] = useState<string | null>(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setDestination(session ? "/app" : "/auth");
    });
  }, []);

  if (!destination) return (
    <>
      <style>{`@keyframes _spin { to { transform: rotate(360deg); } }`}</style>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "100vh" }}>
        <div style={{ width: 24, height: 24, borderRadius: "50%", border: "2px solid #d1d5db", borderTopColor: "#6b7280", animation: "_spin 0.7s linear infinite" }} />
      </div>
    </>
  );
  return <Navigate to={destination} replace />;
}

const router = createHashRouter([
  { path: "/ui-library", element: <UILibrary />, errorElement: <RouteError /> },
  { path: "/auth",       element: <Auth />,       errorElement: <RouteError /> },
  { path: "/",           element: <Launcher />,   errorElement: <RouteError /> },
  {
    path: "/app",
    element: <AppLayout />,
    errorElement: <RouteError />,
    children: [
      { index: true, element: null },
      { path: "search",   element: <Search /> },
      { path: "settings", element: <Settings /> },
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
