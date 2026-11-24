import { Link, useRouteLoaderData } from "react-router-dom";
import type { RootData } from "../lib/rootSongbook";

export function ActiveSongbookTray() {
  const data = useRouteLoaderData<RootData>("root");
  const active = data?.activeSongbook ?? null;

  return (
    <div className="songbook-tray no-print">
      <div className="tray-inner">
        <span className="tray-label">Active songbook</span>
        {active ? (
          <>
            <Link to={`/books/${active.id}`} className="tray-name">
              {active.name}
            </Link>
            <span className="tray-count">
              {active.song_count} {active.song_count === 1 ? "song" : "songs"}
            </span>
          </>
        ) : (
          <span className="tray-empty">None chosen</span>
        )}
        <Link to="/books" className="tray-manage">
          {active ? "Manage" : "Choose a book"}
        </Link>
      </div>
    </div>
  );
}
