import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useNavigation } from "react-router-dom";
import { FileMusic, Moon, Plus, Sun } from "lucide-react";
import { ActiveSongbookTray } from "./ActiveSongbookTray";
import { Button } from "./ui/button";

type Theme = "light" | "dark";

function readInitialTheme(): Theme {
  return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}

export function AppLayout() {
  const [theme, setTheme] = useState<Theme>(readInitialTheme);
  const navigation = useNavigation();
  const busy = navigation.state !== "idle";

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
            <NavLink
              to="/books"
              className={({ isActive }) => `nav-link${isActive ? " is-active" : ""}`}
            >
              Songbooks
            </NavLink>
          </nav>

          <div className="header-actions">
            <Button asChild size="sm" className="header-new">
              <Link to="/song/new">
                <Plus />
                New song
              </Link>
            </Button>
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

      <ActiveSongbookTray />

      <main id="main" className="page">
        <Outlet />
      </main>

      <footer className="app-footer">
        <p>
          Chord Sheet formats charts you paste in. Search stays links only; importing a
          page is an explicit action you preview before saving.
        </p>
      </footer>
    </div>
  );
}
