import { existsSync } from "node:fs";
import path from "node:path";
import cors from "cors";
import express, { type NextFunction, type Request, type Response } from "express";
import helmet from "helmet";
import { HttpError } from "../shared/errors";
import importRouter from "../features/import/routes";
import searchRouter from "../features/search/routes";
import songbooksRouter from "../features/songbooks/routes";
import songsRouter from "../features/songs/routes";
import authRouter from "../features/auth/routes";

const DEV_ORIGIN = "http://localhost:5173";

// `pnpm --filter server start` runs from the server folder, so the client build is one level up.
const CLIENT_DIST = path.resolve(process.cwd(), "../client/dist");

export function createApp() {
  const app = express();

  app.disable("x-powered-by");
  app.set("trust proxy", 1); // Render sits behind a proxy (needed for secure cookies)
  app.use(helmet());
  app.use(cors({ origin: DEV_ORIGIN, credentials: true }));
  app.use(express.json({ limit: "128kb" }));

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true });
  });
  app.use("/api/songs", songsRouter);
  app.use("/api/songbooks", songbooksRouter);
  app.use("/api/search", searchRouter);
  app.use("/api/import", importRouter);
  app.use("/api/auth", authRouter);

  // Serve the built React app (after the API routes, before the 404 handler)
  if (existsSync(CLIENT_DIST)) {
    app.use(express.static(CLIENT_DIST));
    app.use((req, res, next) => {
      if (req.method !== "GET" || req.path.startsWith("/api")) {
        next();
        return;
      }
      res.sendFile(path.join(CLIENT_DIST, "index.html"));
    });
  }

  app.use((_req, res) => {
    res.status(404).json({ error: "Not found." });
  });
  app.use(errorHandler);

  return app;
}

function errorHandler(
  error: unknown,
  _req: Request,
  res: Response,
  next: NextFunction,
): void {
  if (res.headersSent) {
    next(error);
    return;
  }

  if (error instanceof HttpError) {
    res.status(error.status).json({ error: error.message });
    return;
  }

  const bodyError = error as { type?: string; status?: number };
  if (bodyError.type === "entity.too.large") {
    res.status(413).json({ error: "Request body is too large." });
    return;
  }
  if (bodyError.type === "entity.parse.failed") {
    res.status(400).json({ error: "Request body must be valid JSON." });
    return;
  }

  console.error(error);
  res.status(500).json({ error: "Something went wrong on the server." });
}