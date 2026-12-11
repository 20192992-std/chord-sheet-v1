import {
  Form,
  Link,
  useLoaderData,
  useNavigation,
  type LoaderFunctionArgs,
} from "react-router-dom";
import { ExternalLink, FileInput, Plus, Search } from "lucide-react";
import type { SearchResponse, SearchResult } from "@shared/types";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { api } from "@/shared/lib/api";

interface SearchData {
  q: string;
  results: SearchResult[];
  error: string | null;
}

export async function searchLoader({ request }: LoaderFunctionArgs): Promise<SearchData> {
  const q = new URL(request.url).searchParams.get("q")?.trim() ?? "";
  if (!q) return { q: "", results: [], error: null };

  try {
    const data = await api<SearchResponse>(`/api/search?q=${encodeURIComponent(q)}`);
    return { q, results: data.results, error: null };
  } catch (error) {
    return {
      q,
      results: [],
      error: error instanceof Error ? error.message : "Search failed. Try again.",
    };
  }
}

export function SearchPage() {
  const { q, results, error } = useLoaderData() as SearchData;
  const navigation = useNavigation();
  const busy = navigation.state === "loading" && navigation.location?.pathname === "/search";

  return (
    <div className="search-page">
      <div className="page-head">
        <div className="page-intro">
          <p className="eyebrow">Find a chart</p>
          <h1 className="page-title">Search the web</h1>
          <p className="page-sub">
            Chord Sheet points you to chart pages. Search itself never fetches a page;
            importing is an explicit step you review in the editor.
          </p>
        </div>
      </div>

      <Form method="get" role="search" className="search-bar search-bar-wide">
        <label className="sr-only" htmlFor="web-search">
          Search for a song or artist
        </label>
        <Input
          key={q}
          id="web-search"
          name="q"
          type="search"
          defaultValue={q}
          placeholder="Song, artist, or a few words"
          maxLength={200}
          required
          autoComplete="off"
        />
        <Button type="submit" disabled={busy}>
          <Search />
          {busy ? "Searching…" : "Search"}
        </Button>
      </Form>

      <aside className="note">
        <p>
          <strong>How this works:</strong> Open a result to read it, or send one to the
          editor, fetch it, and review the extracted text before saving anything.
        </p>
        <Button asChild size="sm" variant="outline">
          <Link to="/song/new">
            <Plus />
            Paste into new song
          </Link>
        </Button>
      </aside>

      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}

      {!error && q && results.length === 0 && (
        <div className="empty-state">
          <h2>No results</h2>
          <p>Try the song title and artist together, or add the chord chart yourself.</p>
          <div className="empty-actions">
            <Button asChild>
              <Link to="/song/new">
                <Plus />
                Open the editor
              </Link>
            </Button>
          </div>
        </div>
      )}

      {!error && results.length > 0 && (
        <>
          <p className="result-count" role="status">
            {results.length} {results.length === 1 ? "result" : "results"} for “{q}”
          </p>
          <ul className="result-list">
            {results.map((result) => (
              <li key={result.url}>
                <div className="result-card">
                  <div className="result-head">
                    <h2>
                      <a href={result.url} target="_blank" rel="noreferrer noopener">
                        {result.title}
                      </a>
                    </h2>
                    <Badge variant="outline" className="domain-chip">
                      {result.domain}
                    </Badge>
                  </div>
                  {result.snippet && <p className="result-snippet">{result.snippet}</p>}
                  <div className="result-actions">
                    <Button asChild size="sm" variant="outline">
                      <a href={result.url} target="_blank" rel="noreferrer noopener">
                        <ExternalLink />
                        Open source
                      </a>
                    </Button>
                    <Button asChild size="sm" variant="outline">
                      <Link to={`/song/new?import=${encodeURIComponent(result.url)}`}>
                        <FileInput />
                        Import to editor
                      </Link>
                    </Button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}

      {!q && !error && (
        <div className="empty-state">
          <h2>Look up a song</h2>
          <p>
            Search results are links only. Importing a page is an explicit action you
            review in the editor before saving.
          </p>
        </div>
      )}
    </div>
  );
}
