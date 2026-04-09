import { useMemo } from "react";

const GITHUB_CLIENT_ID = import.meta.env.VITE_GITHUB_CLIENT_ID;
const GITHUB_REDIRECT_URI = import.meta.env.VITE_GITHUB_REDIRECT_URI;
const GITHUB_SCOPE = "read:user user:email";

const GithubSignInButton = ({ onError, disabled, buttonText }) => {
  const errorMessage = useMemo(() => {
    if (!GITHUB_CLIENT_ID) return "GitHub client ID is not configured.";
    if (!GITHUB_REDIRECT_URI) return "GitHub redirect URI is not configured.";
    return null;
  }, []);

  const handleClick = () => {
    if (disabled) return;
    if (errorMessage) {
      onError?.(errorMessage);
      return;
    }

    const params = new URLSearchParams({
      client_id: GITHUB_CLIENT_ID,
      scope: GITHUB_SCOPE,
      redirect_uri: GITHUB_REDIRECT_URI,
      allow_signup: "true",
      state: Math.random().toString(36).slice(2),
    });

    window.location.href = `https://github.com/login/oauth/authorize?${params.toString()}`;
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={disabled}
      className="w-full inline-flex items-center justify-center gap-2 rounded-full border border-border bg-card px-4 py-2 text-sm text-gray-800 transition hover:bg-accent hover:text-accent-foreground disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
    >
      <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M12 0C5.38 0 0 5.37 0 12c0 5.3 3.438 9.79 8.205 11.39.6.113.82-.26.82-.577 0-.285-.01-1.04-.016-2.04-3.338.726-4.043-1.612-4.043-1.612-.546-1.387-1.333-1.757-1.333-1.757-1.09-.745.083-.73.083-.73 1.205.085 1.84 1.237 1.84 1.237 1.07 1.835 2.807 1.305 3.492.998.108-.775.418-1.305.762-1.605-2.665-.303-5.466-1.336-5.466-5.93 0-1.31.468-2.38 1.235-3.22-.124-.303-.535-1.523.117-3.176 0 0 1.008-.322 3.3 1.23a11.5 11.5 0 0 1 3.003-.404 11.5 11.5 0 0 1 3.003.404c2.29-1.552 3.296-1.23 3.296-1.23.654 1.653.243 2.873.12 3.176.77.84 1.233 1.91 1.233 3.22 0 4.61-2.803 5.625-5.475 5.92.43.37.814 1.102.814 2.222 0 1.605-.014 2.896-.014 3.286 0 .32.216.694.825.576C20.565 21.79 24 17.3 24 12c0-6.63-5.38-12-12-12Z" />
      </svg>
      {buttonText || "Continue with GitHub"}
    </button>
  );
};

export default GithubSignInButton;
