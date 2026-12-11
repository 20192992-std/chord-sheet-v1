import { Link, isRouteErrorResponse, useRouteError } from "react-router-dom";
import { Home, RefreshCw } from "lucide-react";
import { Button } from "@/shared/components/ui/button";

function describe(error: unknown): string {
  if (isRouteErrorResponse(error)) {
    if (typeof error.data === "string" && error.data.trim()) return error.data;
    return error.status === 404 ? "That page or song could not be found." : error.statusText;
  }
  if (error instanceof Error && error.message) return error.message;
  return "An unexpected error occurred.";
}

export function RouteError() {
  const error = useRouteError();

  return (
    <div className="error-page">
      <div className="error-card">
        <p className="eyebrow">Chord Sheet</p>
        <h1 className="page-title">Something went wrong</h1>
        <p className="error-text" role="alert">
          {describe(error)}
        </p>
        <div className="error-actions">
          <Button asChild>
            <Link to="/">
              <Home />
              Back to library
            </Link>
          </Button>
          <Button type="button" variant="outline" onClick={() => window.location.reload()}>
            <RefreshCw />
            Reload page
          </Button>
        </div>
      </div>
    </div>
  );
}
