import { useEffect, useState, useRef, useCallback } from "react";

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID;
const CLIENT_URL = import.meta.env.VITE_CLIENT_URL;

const loadGoogleScript = () => {
  return new Promise((resolve, reject) => {
    if (window.google?.accounts?.id) {
      return resolve();
    }

    const existing = document.querySelector('script[src="https://accounts.google.com/gsi/client"]');
    if (existing) {
      existing.addEventListener("load", () => resolve());
      existing.addEventListener("error", () => reject(new Error("Google SDK failed to load")));
      return;
    }

    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Google SDK failed to load"));
    document.body.appendChild(script);
  });
};

const GoogleSignInButton = ({ onSuccess, onError, disabled, gBtnText }) => {
  const [initializing, setInitializing] = useState(true);
  const [configError, setConfigError] = useState(null);
  const buttonRef = useRef(null);
  const initializedRef = useRef(false);

  const handleResponse = useCallback(
    async (response) => {
      if (!response?.credential) {
        onError?.("Google authentication failed. Please try again.");
        return;
      }
      await onSuccess(response.credential);
    },
    [onError, onSuccess]
  );

  useEffect(() => {
    const init = async () => {
      if (!GOOGLE_CLIENT_ID) {
        setConfigError("Google client ID is not configured.");
        setInitializing(false);
        return;
      }

      const currentOrigin = window.location.origin;
      if (CLIENT_URL && currentOrigin !== CLIENT_URL) {
        setConfigError(
          `Google OAuth origin mismatch. Current site origin is ${currentOrigin}, but configured CLIENT_URL is ${CLIENT_URL}. ` +
          `Make sure this origin is added to the Google OAuth authorized JavaScript origins for your client ID.`
        );
        setInitializing(false);
        return;
      }

      try {
        await loadGoogleScript();
        if (!window.google?.accounts?.id || !buttonRef.current) {
          throw new Error("Google SDK loaded, but the sign-in button could not be initialized.");
        }

        window.google.accounts.id.initialize({
          client_id: GOOGLE_CLIENT_ID,
          callback: handleResponse,
          ux_mode: "popup",
          auto_select: false,
        });

        window.google.accounts.id.renderButton(buttonRef.current, {
          type: "standard",
          theme: "outline",
          shape: "pill",
          size: "large",
          width: "100%",
          text: gBtnText,
        });
        initializedRef.current = true;
      } catch (err) {
        setConfigError(err.message || "Google sign-in initialization failed");
      } finally {
        setInitializing(false);
      }
    };

    init();
  }, [handleResponse]);

  if (configError) {
    return (
      <div className="space-y-2 text-left">
        <p className="text-sm text-destructive">{configError}</p>
      </div>
    );
  }

  return <div ref={buttonRef} className="w-full" />;
};

export default GoogleSignInButton;
