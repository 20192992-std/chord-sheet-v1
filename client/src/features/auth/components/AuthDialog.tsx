import { useEffect, useRef, useState, type FormEvent } from "react";
import { FileMusic } from "lucide-react";
import type { AuthResponse } from "@shared/types";
import { Button } from "@/shared/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import { Input } from "@/shared/components/ui/input";
import { api } from "@/shared/lib/api";

export type AuthMode = "login" | "register";

interface AuthDialogProps {
  initialMode?: AuthMode;
  redirectTo?: string | null;
  fallback: string;
  onClose: () => void;
  onSuccess: (destination: string) => void;
}

/** Only follow same-origin, path-style redirects supplied by the app. */
function safeDestination(value: string | null | undefined, fallback: string): string {
  if (value?.startsWith("/") && !value.startsWith("//") && !value.includes("\\")) {
    return value;
  }
  return fallback;
}

export function AuthDialog({
  initialMode = "login",
  redirectTo,
  fallback,
  onClose,
  onSuccess,
}: AuthDialogProps) {
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    const first = formRef.current?.querySelector<HTMLInputElement>("input");
    first?.focus();
  }, [mode]);

  function switchMode(next: AuthMode) {
    setMode(next);
    setError(null);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    const form = new FormData(event.currentTarget);
    const body =
      mode === "register"
        ? {
            fullName: String(form.get("fullName") ?? ""),
            email: String(form.get("email") ?? ""),
            password: String(form.get("password") ?? ""),
          }
        : {
            email: String(form.get("email") ?? ""),
            password: String(form.get("password") ?? ""),
          };

    try {
      await api<AuthResponse>(`/api/auth/${mode === "register" ? "register" : "login"}`, {
        method: "POST",
        body: JSON.stringify(body),
      });
      onSuccess(safeDestination(redirectTo, fallback));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Account request failed.");
      setBusy(false);
    }
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="auth-modal max-w-[400px] gap-0 p-6">
        <div className="auth-brand">
          <span className="auth-mark" aria-hidden="true">
            <FileMusic />
          </span>
          <span>Chord Sheet</span>
        </div>

        <DialogHeader>
          <DialogTitle className="text-2xl">
            {mode === "login" ? "Welcome back" : "Create your account"}
          </DialogTitle>
          <DialogDescription className="auth-sub">
            {mode === "login"
              ? "Log in to save songs, transpose on the fly, and build printable songbooks."
              : "Save your charts and build printable songbooks. Browsing stays free."}
          </DialogDescription>
        </DialogHeader>

        <div className="auth-tabs" role="group" aria-label="Account mode">
          <button
            type="button"
            aria-pressed={mode === "login"}
            className={mode === "login" ? "is-on" : ""}
            onClick={() => switchMode("login")}
          >
            Log in
          </button>
          <button
            type="button"
            aria-pressed={mode === "register"}
            className={mode === "register" ? "is-on" : ""}
            onClick={() => switchMode("register")}
          >
            Sign up
          </button>
        </div>

        <form className="auth-form" ref={formRef} onSubmit={submit}>
          {mode === "register" && (
            <label>
              Full name
              <Input
                name="fullName"
                type="text"
                maxLength={100}
                required
                autoComplete="name"
              />
            </label>
          )}
          <label>
            Email
            <Input
              name="email"
              type="email"
              maxLength={254}
              required
              autoComplete="email"
            />
          </label>
          <label>
            Password
            <Input
              name="password"
              type="password"
              minLength={mode === "register" ? 8 : 1}
              maxLength={200}
              required
              autoComplete={mode === "register" ? "new-password" : "current-password"}
            />
          </label>
          {mode === "register" && (
            <p className="auth-hint">Use at least 8 characters.</p>
          )}
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          <Button type="submit" className="auth-submit" disabled={busy}>
            {busy ? "Please wait…" : mode === "login" ? "Log in" : "Create account"}
          </Button>
        </form>

        <p className="auth-foot">
          {mode === "login" ? "New here? " : "Already have an account? "}
          <button
            type="button"
            onClick={() => switchMode(mode === "login" ? "register" : "login")}
          >
            {mode === "login" ? "Create an account" : "Log in instead"}
          </button>
          <span className="auth-foot-sep" aria-hidden="true"> · </span>
          <button type="button" onClick={onClose}>
            Keep browsing
          </button>
        </p>
      </DialogContent>
    </Dialog>
  );
}
