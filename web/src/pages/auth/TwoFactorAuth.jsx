import { useEffect, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { Loader } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useAuth } from "@context/authContext";
import { verify2FA } from "@services/authService";

const TwoFactorAuth = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const {
    twoFARequired,
    twoFASetupRequired,
    twoFAUserId,
    twoFAQrCode,
    twoFASecret,
    complete2FA,
    clear2FA,
    isAuthenticated,
  } = useAuth();

  const [code, setCode] = useState("");
  const [localError, setLocalError] = useState("");
  const [loading, setLoading] = useState(false);

  const pendingTwoFA = location.state?.twoFA || twoFARequired;
  const pendingSetup = location.state?.requireSetup || twoFASetupRequired;
  const pendingUserId = location.state?.userId || twoFAUserId;
  const pendingQrCode = location.state?.qr_code || twoFAQrCode;
  const pendingSecret = location.state?.secret || twoFASecret;

  useEffect(() => {
    if (isAuthenticated) {
      navigate("/", { replace: true });
      return;
    }

    if (!pendingTwoFA && !pendingSetup) {
      navigate("/login", { replace: true });
    }
  }, [isAuthenticated, pendingTwoFA, pendingSetup, navigate]);

  useEffect(() => {
    return () => clear2FA();
  }, [clear2FA]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setLocalError("");

    if (!code.trim()) {
      setLocalError("Please enter the 6-digit authenticator code.");
      return;
    }

    if (!pendingUserId) {
      setLocalError("Unable to verify 2FA without a valid login session.");
      return;
    }

    setLoading(true);

    try {
      const res = await verify2FA({ userId: pendingUserId, token: code.trim() });
      const data = res.data?.data;

      if (!data?.token || !data?.user) {
        setLocalError("Failed to verify the code. Please try again.");
        setLoading(false);
        return;
      }

      complete2FA({ accessToken: data.token, user: data.user });
      navigate("/", { replace: true });
    } catch (err) {
      setLocalError(err.response?.data?.message || "Invalid or expired 2FA code.");
      setLoading(false);
    }
  };

  const renderSetupInfo = () => {
    if (!pendingSetup) return null;

    return (
      <div className="space-y-4 rounded-xl border border-border bg-muted p-4">
        <p className="text-sm font-medium text-foreground">Set up your authenticator app</p>
        <p className="text-sm text-muted-foreground">
          Scan the QR code below into your authenticator app, or enter the secret manually.
        </p>
        {(pendingQrCode || twoFAQrCode) && (
          <img src={pendingQrCode || twoFAQrCode} alt="2FA QR code" className="h-52 w-52 rounded-lg border border-border object-contain" />
        )}
        {(pendingSecret || twoFASecret) && (
          <div className="rounded-lg bg-slate-950/5 p-3 text-sm text-foreground break-all">
            <span className="font-medium">Secret: </span>{pendingSecret || twoFASecret}
          </div>
        )}
      </div>
    );
  };

  const title = pendingSetup ? "Complete 2FA setup" : "Two-factor authentication required";
  const description = pendingSetup
    ? "Enter the 6-digit code from your authenticator app to finish setup and sign in."
    : "Enter the 6-digit code from your authenticator app to complete sign in.";

  return (
    <div className="min-h-screen flex items-center justify-center bg-muted px-4 py-8">
      <div className="w-full max-w-lg rounded-2xl border border-border bg-card p-8 shadow-lg">
        <h1 className="text-2xl font-bold text-foreground mb-2">{title}</h1>
        <p className="text-sm text-muted-foreground mb-6">{description}</p>

        {renderSetupInfo()}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="twofa-code" className="block text-sm font-medium text-foreground mb-1">
              Authenticator code
            </label>
            <Input
              id="twofa-code"
              type="text"
              value={code}
              onChange={(event) => setCode(event.target.value)}
              placeholder="Enter 6-digit code"
              pattern="\d{6}"
              maxLength={6}
              autoComplete="one-time-code"
            />
          </div>

          {localError && <p className="text-sm text-destructive">{localError}</p>}

          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? <Loader className="animate-spin" /> : "Verify code"}
          </Button>

          <Button
            type="button"
            variant="secondary"
            className="w-full"
            onClick={() => navigate("/login", { replace: true })}
          >
            Back to sign in
          </Button>
        </form>
      </div>
    </div>
  );
};

export default TwoFactorAuth;
