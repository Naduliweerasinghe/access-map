import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Loader } from "lucide-react"; 
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import GoogleSignInButton from "@/components/GoogleSignInButton";
import GithubSignInButton from "@/components/GithubSignInButton";
import { useAuth } from "@context/authContext";
import AccessMapLogo from "@assets/access-map-logo.png";

const Register = () => {
  const navigate = useNavigate();
  const { register, googleLogin, logout, loading, error, clearError, isAuthenticated } = useAuth();

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [localError, setLocalError] = useState("");

  const gBtnText = "signup_with";

  useEffect(() => {
    if (isAuthenticated) {
      // If user is already logged in, send them to home
      navigate("/", { replace: true });
    }
  }, [isAuthenticated, navigate]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    clearError();
    setLocalError("");

    if (!firstName || !lastName || !email || !password || !confirmPassword) {
      setLocalError("Please fill in all fields.");
      return;
    }

    if (password !== confirmPassword) {
      setLocalError("Passwords do not match.");
      return;
    }

    const result = await register({ firstName, lastName, email, password });

    if (result.success) {
      // Register calls auth context and sets session; we need un-auth for explicit login flow
      await logout();
      navigate("/login", { replace: true });
    } else {
      setLocalError(result.message || "Registration failed. Please try again.");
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
        <h1 className="text-2xl font-bold text-foreground mb-6 text-center">Welcome to Access Map</h1>

        <div className="space-y-4">
          <GoogleSignInButton
            onSuccess={handleGoogleAuthSuccess}
            onError={(message) => setLocalError(message)}
            disabled={loading}
            gBtnText={gBtnText}
          />
          <GithubSignInButton onError={(message) => setLocalError(message)} disabled={loading} buttonText="Sign up with GitHub" />

          <div className="flex items-center gap-2 text-sm text-muted-foreground pb-1">
            <span className="h-px flex-1 bg-border" />
            <span>or</span>
            <span className="h-px flex-1 bg-border" />
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-foreground mb-1" htmlFor="first-name">
                First Name
              </label>
              <Input
                id="first-name"
                type="text"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                placeholder="First name"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-foreground mb-1" htmlFor="last-name">
                Last Name
              </label>
              <Input
                id="last-name"
                type="text"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                placeholder="Last name"
                required
              />
            </div>
          </div>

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
              placeholder="Choose a secure password"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-foreground mb-1" htmlFor="confirm-password">
              Confirm password
            </label>
            <Input
              id="confirm-password"
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter password"
              required
            />
          </div>

          {(localError || error) && (
            <p className="text-sm text-destructive">{localError || error}</p>
          )}

          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? <Loader className="animate-spin" /> : "Sign Up"}
          </Button>
        </form>

        <p className="mt-4 text-sm text-muted-foreground">
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-primary hover:underline">
            Sign In
          </Link>
        </p>
      </div>
    </div>
  );
};

export default Register;