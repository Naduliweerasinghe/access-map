import { useState, useEffect } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { Loader } from "lucide-react"; 
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import GoogleSignInButton from "@/components/GoogleSignInButton";
import GithubSignInButton from "@/components/GithubSignInButton";
import { useAuth } from "@context/authContext";
import AccessMapLogo from "@assets/access-map-logo.png";

const Login = () => {
  const navigate = useNavigate();
  const { login, googleLogin, loading, error, clearError, clear2FA, isAuthenticated } = useAuth();
  const location = useLocation();
  const successMessage = location.state?.message;

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [localError, setLocalError] = useState("");

  const gBtnText = "signin_with";

  useEffect(() => {
    clear2FA();
    if (isAuthenticated) {
      navigate("/", { replace: true });
    }
  }, [isAuthenticated, navigate, clear2FA]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    clearError();
    setLocalError("");

    if (!email || !password) {
      setLocalError("Please fill in both email and password.");
      return;
    }

    const result = await login({ email, password });

    if (result.success) {
      if (result.require2fa || result.requireSetup) {
        navigate("/2fa", {
          replace: true,
          state: {
            twoFA: true,
            requireSetup: !!result.requireSetup,
            userId: result.userId,
            qr_code: result.qr_code,
            secret: result.secret,
          },
        });
        return;
      }
      navigate("/", { replace: true });
    } else {
      setLocalError(result.message || "Login failed. Please try again.");
    }
  };

  const handleGoogleAuthSuccess = async (idToken) => {
    clearError();
    setLocalError("");

    const result = await googleLogin(idToken);
    if (result.success) {
      navigate("/", { replace: true });
    } else {
      setLocalError(result.message || "Google authentication failed. Please try again.");
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-muted px-4 py-8">
      <div className="w-full max-w-lg rounded-2xl border border-border bg-card p-8 shadow-lg">
        <img src={AccessMapLogo} alt="Access Map Logo" className="w-24 h-24 mb-1 mx-auto" />
        <h1 className="text-2xl font-bold text-foreground mb-6 text-center">Sign in to your account</h1>

        <div className="space-y-4">
          <GoogleSignInButton
            onSuccess={handleGoogleAuthSuccess}
            onError={(message) => setLocalError(message)}
            disabled={loading}
            gBtnText={gBtnText}
          />
          <GithubSignInButton onError={(message) => setLocalError(message)} disabled={loading} buttonText="Sign in with GitHub" />

          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <span className="h-px flex-1 bg-border" />
            <span>or</span>
            <span className="h-px flex-1 bg-border" />
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-foreground mb-1" htmlFor="email">
              Email
            </label>
            <Input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-foreground mb-1" htmlFor="password">
              Password
            </label>
            <Input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Your password"
              required
            />

            <p>
              <Link to="/forgot-password" className="font-semibold text-primary hover:underline text-xs flex justify-end pt-2">
                Forgot password?
              </Link>
            </p>
          </div>

          {(localError || error || successMessage) && (
            <p className={`text-sm ${localError || error ? "text-destructive" : "text-success"}`}>
              {localError || error || successMessage}
            </p>
          )}

          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? <Loader className="animate-spin" /> : "Sign In"}
          </Button>
        </form>

        <div className="mt-4 text-sm text-muted-foreground space-y-2">
          <p>
            Don’t have an account?{' '}
            <Link to="/register" className="font-semibold text-primary hover:underline">
              Create one
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export default Login;