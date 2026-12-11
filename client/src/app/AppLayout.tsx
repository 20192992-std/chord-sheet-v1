import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useNavigation, useRouteLoaderData } from "react-router-dom";
import { FileMusic, Moon, Plus, Sun } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { AuthDialog, type AuthMode } from "@/features/auth/components/AuthDialog";
import type { RootData } from "./rootSongbook";
import { api } from "@/shared/lib/api";
import type { AuthResponse } from "@shared/types";

type Theme = "light" | "dark";

function readInitialTheme(): Theme {
  return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}

export function AppLayout() {
  const [theme, setTheme] = useState<Theme>(readInitialTheme);
  const [authMode, setAuthMode] = useState<AuthMode | null>(null);
  const navigation = useNavigation();
  const busy = navigation.state !== "idle";
  const root = useRouteLoaderData<RootData>("root");
  const user = root?.user ?? null;

  const initials = user
    ? user.fullName
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0])
        .join("")
        .toUpperCase() || "?"
    : "";

  async function logout() {
    await api<AuthResponse>("/api/auth/logout", { method: "POST" });
    window.location.assign("/");
  }

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem("chord-sheet-theme", theme);
    } catch {
      // Local storage can be unavailable in private modes; the theme still applies.
    }
  }, [theme]);

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      {busy && <div className="route-progress" role="progressbar" aria-label="Loading page" />}

      <header className="app-header">
        <div className="header-inner">
          <Link to="/" className="brand" aria-label="Chord Sheet home">
            <FileMusic className="size-5" aria-hidden="true" />
            <span>Chord Sheet</span>
          </Link>

          <nav className="main-nav" aria-label="Main navigation">
            <NavLink
              to="/"
              end
              className={({ isActive }) => `nav-link${isActive ? " is-active" : ""}`}
            >
              Library
            </NavLink>
            <NavLink
              to="/search"
              className={({ isActive }) => `nav-link${isActive ? " is-active" : ""}`}
            >
              Search
            </NavLink>
            {user && (
              <NavLink
                to="/books"
                className={({ isActive }) => `nav-link${isActive ? " is-active" : ""}`}
              >
                Songbooks
              </NavLink>
            )}
          </nav>

          <div className="header-actions">
            {user ? (
              <>
                <span className="header-user" title={user.email}>
                  <span className="header-avatar" aria-hidden="true">
                    {initials}
                  </span>
                  <span className="header-user-name">{user.fullName}</span>
                  {user.isAdmin && user.fullName.trim().toLowerCase() !== "admin" && (
                    <span className="header-role">Admin</span>
                  )}
                </span>
                <Button type="button" size="sm" variant="outline" onClick={logout}>
                  Log out
                </Button>
              </>
            ) : (
              <>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setAuthMode("login")}
                >
                  Log in
                </Button>
                <Button
                  type="button"
                  size="sm"
                  className="header-signup"
                  onClick={() => setAuthMode("register")}
                >
                  Sign up
                </Button>
              </>
            )}
            {user && (
              <Button asChild size="sm" className="header-new">
                <Link to="/song/new">
                  <Plus />
                  New song
                </Link>
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
              aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
              title={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
              className="text-muted-foreground"
            >
              {theme === "dark" ? <Sun /> : <Moon />}
            </Button>
          </div>
        </div>
      </header>

      <main id="main" className="page">
        <Outlet />
      </main>

      <footer className="app-footer">
        <p>
          Chord Sheet formats charts you paste in. Search stays links only; importing a
          page is an explicit action you preview before saving.
        </p>
      </footer>

      {authMode && (
        <AuthDialog
          initialMode={authMode}
          fallback={`${window.location.pathname}${window.location.search}`}
          onClose={() => setAuthMode(null)}
          onSuccess={(destination) => window.location.assign(destination)}
        />
      )}
    </div>
  );
}
