import { createBrowserRouter } from "react-router-dom";
import { AppLayout } from "./components/AppLayout";
import { RouteError } from "./components/RouteError";
import { BookPage, bookAction, bookLoader } from "./pages/BookPage";
import { BooksPage, booksAction, booksLoader } from "./pages/BooksPage";
import { EditorPage, editorAction, editorLoader } from "./pages/EditorPage";
import { HomePage, homeLoader } from "./pages/HomePage";
import { SearchPage, searchLoader } from "./pages/SearchPage";
import { ViewPage, viewLoader } from "./pages/ViewPage";
import { rootAction, rootLoader } from "./lib/rootSongbook";

function BootFallback() {
  return (
    <div className="boot-screen" role="status">
      <p>Loading Chord Sheet…</p>
    </div>
  );
}

export const router = createBrowserRouter([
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
