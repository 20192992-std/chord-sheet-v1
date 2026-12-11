import { createBrowserRouter } from "react-router-dom";
import { AppLayout } from "./AppLayout";
import { RouteError } from "./RouteError";
import { BookPage, bookAction, bookLoader } from "@/features/songbooks/pages/BookPage";
import { BooksPage, booksAction, booksLoader } from "@/features/songbooks/pages/BooksPage";
import { EditorPage, editorAction, editorLoader } from "@/features/songs/pages/EditorPage";
import { HomePage, homeLoader } from "@/features/songs/pages/HomePage";
import { SearchPage, searchLoader } from "@/features/search/pages/SearchPage";
import { ViewPage, viewLoader } from "@/features/songs/pages/ViewPage";
import { rootAction, rootLoader } from "./rootSongbook";
import { PresentationPage, presentationLoader } from "@/features/songbooks/pages/PresentationPage";
import { AuthPage } from "@/features/auth/pages/AuthPage";

function BootFallback() {
  return (
    <div className="boot-screen" role="status">
      <p>Loading Chord Sheet…</p>
    </div>
  );
}

export const router = createBrowserRouter([
  {
    path: "/login",
    element: <AuthPage />,
    errorElement: <RouteError />,
  },
  {
    path: "/books/:id/present",
    element: <PresentationPage />,
    loader: presentationLoader,
    errorElement: <RouteError />,
  },
  {
    path: "/",
    id: "root",
    element: <AppLayout />,
    loader: rootLoader,
    action: rootAction,
    errorElement: <RouteError />,
    hydrateFallbackElement: <BootFallback />,
    children: [
      {
        index: true,
        element: <HomePage />,
        loader: homeLoader,
        errorElement: <RouteError />,
      },
      {
        path: "search",
        element: <SearchPage />,
        loader: searchLoader,
        errorElement: <RouteError />,
      },
      {
        path: "books",
        element: <BooksPage />,
        loader: booksLoader,
        action: booksAction,
        errorElement: <RouteError />,
      },
      {
        path: "books/:id",
        element: <BookPage />,
        loader: bookLoader,
        action: bookAction,
        errorElement: <RouteError />,
      },
      {
        path: "song/new",
        element: <EditorPage />,
        loader: editorLoader,
        action: editorAction,
        errorElement: <RouteError />,
      },
      {
        path: "song/:id",
        element: <EditorPage />,
        loader: editorLoader,
        action: editorAction,
        errorElement: <RouteError />,
      },
      {
        path: "song/:id/view",
        element: <ViewPage />,
        loader: viewLoader,
        errorElement: <RouteError />,
      },
    ],
  },
]);
