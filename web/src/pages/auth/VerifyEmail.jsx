import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Loader } from "lucide-react";
import { Button } from "@/components/ui/button";
import { verifyEmail } from "@/services/authService";

const VerifyEmail = () => {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token");
  const [status, setStatus] = useState("idle");
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!token) {
      setStatus("error");
      setMessage("Verification token is missing from the link.");
    }
  }, [token]);

  const handleVerify = async () => {
    if (!token) return;

    setStatus("verifying");
    setMessage("");

    try {
      await verifyEmail(token);
      setStatus("success");
      setMessage("Email Verified Successfully!");
    } catch (err) {
      setStatus("error");
      setMessage(
        err.response?.data?.message ||
          "Unable to verify your email. Please try again or contact support."
      );
    }
  };

  const isVerifying = status === "verifying";
  const showSuccess = status === "success";

  return (
    <div className="min-h-screen flex items-center justify-center bg-muted px-4 py-8">
      <div className="w-full max-w-lg rounded-2xl border border-border bg-card p-8 shadow-lg">
        <h1 className="text-2xl font-bold text-foreground mb-4">Verify your email</h1>
        <p className="text-sm text-muted-foreground mb-6">
          Click the button below to confirm your email address and complete registration.
        </p>

        {message && (
          <div
            className={`rounded-lg border px-4 py-3 mb-6 text-sm ${
              showSuccess
                ? "border-green-600/30 bg-green-600/10 text-green-600"
                : status === "error"
                ? "border-destructive/30 bg-destructive/10 text-destructive"
                : "border-border bg-background text-foreground"
            }`}
          >
            {message}
          </div>
        )}

        {showSuccess ? (
          <div className="space-y-4">
            <p className="text-base text-foreground">
              Your email is verified. You can now sign in to your account.
            </p>
            <Button asChild className="w-full">
              <Link to="/login">Go to sign in</Link>
            </Button>
          </div>
        ) : (
          <div className="space-y-4">
            <Button
              type="button"
              className="w-full"
              onClick={handleVerify}
              disabled={!token || isVerifying}
            >
              {isVerifying ? <Loader className="animate-spin" /> : "Verify Email Address"}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
};

export default VerifyEmail;