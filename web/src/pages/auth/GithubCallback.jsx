import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Loader } from "lucide-react";
import { useAuth } from "@context/authContext";

const GithubCallback = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const { githubLogin } = useAuth();

  useEffect(() => {
    const code = searchParams.get("code");
    const redirectUri = window.location.origin + "/auth/github-callback";

    if (!code) {
      setError("GitHub authorization code was not provided.");
      setLoading(false);
      return;
    }

    const signIn = async () => {
      const result = await githubLogin(code, redirectUri);
      if (result.success) {
        navigate("/", { replace: true });
      } else {
        setError(result.message || "GitHub authentication failed. Please try again.");
        setLoading(false);
      }
    };

    signIn();
  }, [searchParams, githubLogin, navigate]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-muted px-4 py-8">
      <div className="w-full max-w-md rounded-2xl border border-border bg-card p-8 shadow-lg text-center">
        {loading ? (
          <>
            <Loader className="mx-auto mb-4 h-8 w-8 animate-spin" />
            <p className="text-foreground">Completing GitHub sign in...</p>
          </>
        ) : (
          <>
            <h1 className="text-xl font-semibold text-foreground mb-4">GitHub sign in failed</h1>
            <p className="text-sm text-destructive">{error}</p>
          </>
        )}
      </div>
    </div>
  );
};

export default GithubCallback;
