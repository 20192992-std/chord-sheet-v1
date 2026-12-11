import { useNavigate, useSearchParams } from "react-router-dom";
import { AuthDialog } from "../components/AuthDialog";

export function AuthPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const mode = searchParams.get("mode") === "register" ? "register" : "login";

  return (
    <AuthDialog
      initialMode={mode}
      redirectTo={searchParams.get("redirect")}
      fallback="/"
      onClose={() => navigate("/", { replace: true })}
      onSuccess={(destination) => window.location.assign(destination)}
    />
  );
}
