import { createContext, useContext, useReducer, useEffect, useCallback } from "react";
import {
  loginUser,
  registerUser,
  logoutUser,
  googleLoginUser,
  githubLoginUser,
  refreshTokenReq,
} from "@services/authService";
import { setAccessToken } from "@services/api";

const initialState = {
  user: null,
  accessToken: null,
  loading: true,
  error: null,
  twoFARequired: false,
  twoFASetupRequired: false,
  twoFAUserId: null,
  twoFAQrCode: null,
  twoFASecret: null,
};

// Reducer
function authReducer(state, action) {
  switch (action.type) {
    case "AUTH_START":
      return {
        ...state,
        loading: true,
        error: null,
        twoFARequired: false,
        twoFASetupRequired: false,
        twoFAUserId: null,
        twoFAQrCode: null,
        twoFASecret: null,
      };

    case "AUTH_SUCCESS": {
      const user = action.payload.user || {};
      return {
        ...state,
        loading: false,
        user: {
          ...user,
          avatar: user.avatar ?? user.profile?.avatar ?? null,
        },
        accessToken: action.payload.accessToken,
        twoFARequired: false,
        twoFASetupRequired: false,
        twoFAUserId: null,
        twoFAQrCode: null,
        twoFASecret: null,
        error: null,
      };
    }

    case "AUTH_ERROR":
      return { ...state, loading: false, error: action.payload };

    case "REQUIRE_2FA":
      return {
        ...state,
        loading: false,
        twoFARequired: true,
        twoFASetupRequired: false,
        twoFAUserId: action.payload.userId,
        error: null,
      };

    case "REQUIRE_2FA_SETUP":
      return {
        ...state,
        loading: false,
        twoFASetupRequired: true,
        twoFARequired: false,
        twoFAUserId: action.payload.userId,
        twoFAQrCode: action.payload.qr_code,
        twoFASecret: action.payload.secret,
        error: null,
      };

    case "SESSION_RESTORED": {
      const user = action.payload.user || {};
      return {
        ...state,
        loading: false,
        user: {
          ...user,
          avatar: user.avatar ?? user.profile?.avatar ?? null,
        },
        accessToken: action.payload.accessToken,
        error: null,
      };
    }

    case "SESSION_FAILED":
      return { ...state, loading: false, user: null, accessToken: null };

    case "UPDATE_USER":
      return {
        ...state,
        user: {
          ...state.user,
          ...action.payload,
        },
      };

    case "LOGOUT":
      return { ...initialState, loading: false };

    case "CLEAR_ERROR":
      return { ...state, error: null };

    case "CLEAR_2FA":
      return {
        ...state,
        twoFARequired: false,
        twoFASetupRequired: false,
        twoFAUserId: null,
        twoFAQrCode: null,
        twoFASecret: null,
      };

    default:
      return state;
  }
}

// Context
const AuthContext = createContext(null);

// Provider
export function AuthProvider({ children }) {
  const [state, dispatch] = useReducer(authReducer, initialState);

  useEffect(() => {
    const restoreSession = async () => {
      try {
        const res = await refreshTokenReq();
        const { accessToken, user } = res.data.data;
        setAccessToken(accessToken);
        dispatch({ type: "SESSION_RESTORED", payload: { accessToken, user } });
      } catch {
        await logoutUser().catch(() => {});
        setAccessToken(null);
        dispatch({ type: "SESSION_FAILED" });
      }
    };
    restoreSession();
  }, []);

  // Actions
  const login = useCallback(async (credentials) => {
    dispatch({ type: "AUTH_START" });
    try {
      const res = await loginUser(credentials);
      const response = res.data ?? {};
      const nested = response.data ?? response;
      const data = nested.data ?? nested;

      if (data?.requireSetup) {
        dispatch({
          type: "REQUIRE_2FA_SETUP",
          payload: {
            userId: data.userId,
            qr_code: data.qr_code,
            secret: data.secret,
          },
        });
        return {
          success: true,
          requireSetup: true,
          userId: data.userId,
          qr_code: data.qr_code,
          secret: data.secret,
        };
      }

      if (data?.require2fa) {
        dispatch({
          type: "REQUIRE_2FA",
          payload: { userId: data.userId },
        });
        return {
          success: true,
          require2fa: true,
          userId: data.userId,
        };
      }

      const authData = data || {};
      setAccessToken(authData.accessToken);
      dispatch({ type: "AUTH_SUCCESS", payload: authData });
      return { success: true };
    } catch (err) {
      const message = err.response?.data?.message || "Login failed";
      dispatch({ type: "AUTH_ERROR", payload: message });
      return { success: false, message };
    }
  }, []);

  const register = useCallback(async (userData) => {
    dispatch({ type: "AUTH_START" });
    try {
      const res = await registerUser(userData);
      const { data } = res.data;
      setAccessToken(data.accessToken);
      dispatch({ type: "AUTH_SUCCESS", payload: data });
      return { success: true };
    } catch (err) {
      const message = err.response?.data?.message || "Registration failed";
      dispatch({ type: "AUTH_ERROR", payload: message });
      return { success: false, message };
    }
  }, []);

  const googleLogin = useCallback(async (idToken) => {
    dispatch({ type: "AUTH_START" });
    try {
      const res = await googleLoginUser(idToken);
      const { data } = res.data;
      setAccessToken(data.accessToken);
      dispatch({ type: "AUTH_SUCCESS", payload: data });
      return { success: true };
    } catch (err) {
      const message = err.response?.data?.message || "Google login failed";
      dispatch({ type: "AUTH_ERROR", payload: message });
      return { success: false, message };
    }
  }, []);

  const githubLogin = useCallback(async (code, redirectUri) => {
    dispatch({ type: "AUTH_START" });
    try {
      const res = await githubLoginUser({ code, redirectUri });
      const { data } = res.data;
      setAccessToken(data.accessToken);
      dispatch({ type: "AUTH_SUCCESS", payload: data });
      return { success: true };
    } catch (err) {
      const message = err.response?.data?.message || "GitHub login failed";
      dispatch({ type: "AUTH_ERROR", payload: message });
      return { success: false, message };
    }
  }, []);

  const complete2FA = useCallback((data) => {
    setAccessToken(data.accessToken);
    dispatch({ type: "AUTH_SUCCESS", payload: data });
  }, []);

  const logout = useCallback(async () => {
    try {
      await logoutUser();
    } catch (err) {
      if (import.meta.env.DEV) console.warn("Logout request failed:", err);
    }
    setAccessToken(null);
    dispatch({ type: "LOGOUT" });
  }, []);

  const updateUser = useCallback((updates) => {
    dispatch({ type: "UPDATE_USER", payload: updates });
  }, []);

  const clearError = useCallback(() => dispatch({ type: "CLEAR_ERROR" }), []);
  const clear2FA   = useCallback(() => dispatch({ type: "CLEAR_2FA" }),   []);

  return (
    <AuthContext.Provider
      value={{
        ...state,
        isAuthenticated: !state.loading && !!state.accessToken,
        login,
        register,
        googleLogin,
        githubLogin,
        complete2FA,
        logout,
        updateUser,
        clearError,
        clear2FA,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within an AuthProvider");
  return context;
}