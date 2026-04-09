const authService = require("../services/auth.service");

const refreshToken = async (req, res, next) => {
  try {
    const token = req.cookies.refreshToken;

    const { accessToken, refreshToken, user } = await authService.refreshToken(token);

    res.cookie("refreshToken", refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "Strict",
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    });

    res.status(200).json({
      success: true,
      data: {
        accessToken,
        user,
      },
    });
  } catch (error) {
    // Clear invalid refresh token so client does not retrigger refresh loops
    res.clearCookie("refreshToken", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "Strict",
    });
    return next(error);
  }
};

const register = async (req, res, next) => {
  try {
    const { user, accessToken, refreshToken } = await authService.register(req.body);

    res.cookie("refreshToken", refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "Strict",
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    });

    res.status(201).json({
      success: true,
      data: {
        user,
        accessToken,
      },
    });
  } catch (error) {
    return next(error);
  }
};

const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    const result = await authService.login(email, password);

    // result may contain flags for 2FA flow
    const requires2faFlow =
      result.requireSetup ||
      result.require2fa ||
      (result.data && (result.data.requireSetup || result.data.require2fa));

    if (requires2faFlow) {
      // swagger documentation for these custom objects is declared in routes
      return res.status(200).json(result);
    }

    const { user, accessToken, refreshToken } = result;

    res.cookie("refreshToken", refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "Strict",
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    });

    res.status(200).json({
      success: true,
      data: {
        user,
        accessToken,
      },
    });
  } catch (error) {
    return next(error);
  }
};

const verifyEmail = async (req, res, next) => {
  try {
    const { token } = req.query;
    await authService.verifyEmail(token);
    res.status(200).json({ 
      success: true, 
      message: "Email verified successfully" 
    });
  } catch (error) {
    return next(error);
  }
};

const forgotPassword = async (req, res, next) => {
  try {
    const { email } = req.body;
    await authService.forgotPassword(email);
    res.status(200).json({ success: true, message: "If an account with that email exists, a reset link has been sent." });
  } catch (error) {
    return next(error);
  }
};

const resetPassword = async (req, res, next) => {
  try {
    const { token, password } = req.body;
    await authService.resetPassword(token, password);
    res.status(200).json({ success: true, message: "Password has been reset successfully" });
  } catch (error) {
    return next(error);
  }
};

// allow authenticated user to update their own password
const changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;
    await authService.changePassword(req.user._id, currentPassword, newPassword);
    res.status(200).json({ success: true, message: "Password updated successfully" });
  } catch (error) {
    return next(error);
  }
};

const googleLogin = async (req, res, next) => {
  try {
    const { idToken } = req.body;
    const { user, accessToken, refreshToken } = await authService.googleLogin(idToken);

    res.cookie("refreshToken", refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "Strict",
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    });

    res.status(200).json({
      success: true,
      data: {
        user,
        accessToken,
      },
    });
  } catch (error) {
    return next(error);
  }
};

const githubLogin = async (req, res, next) => {
  try {
    const { code, redirectUri } = req.body;
    const { user, accessToken, refreshToken } = await authService.githubLogin(code, redirectUri);

    res.cookie("refreshToken", refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "Strict",
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    });

    res.status(200).json({
      success: true,
      data: {
        user,
        accessToken,
      },
    });
  } catch (error) {
    return next(error);
  }
};

// Two factor authentication helpers ---------------------------------------------------

const enableTwoFA = async (req, res, next) => {
  try {
    const { qr_code, secret } = await authService.enableTwoFA(req.user._id);
    return res.status(200).json({
      status: "success",
      message: "2FA setup initiated. Please scan QR code and verify with a token.",
      data: { qr_code, secret },
    });
  } catch (error) {
    return next(error);
  }
};

const verifyTwoFA = async (req, res, next) => {
  try {
    const { userId, token, fromSettings } = req.body;
    const result = await authService.verifyTwoFA(userId, token, !!fromSettings);

    if (!fromSettings && result.data?.refreshToken) {
      res.cookie("refreshToken", result.data.refreshToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "Strict",
        maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
      });
    }

    return res.status(200).json(result);
  } catch (error) {
    return next(error);
  }
};

const disableTwoFA = async (req, res, next) => {
  try {
    const { password } = req.body;
    await authService.disableTwoFA(req.user._id, password);
    return res.status(200).json({
      status: "success",
      message: "2FA disabled successfully",
    });
  } catch (error) {
    return next(error);
  }
};

// logout user by clearing refresh token cookie
const logout = async (req, res, next) => {
  try {
    res.clearCookie("refreshToken", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "Strict",
    });
    res.status(200).json({ success: true, message: "Logged out successfully" });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  refreshToken,
  register,
  login,
  verifyEmail,
  googleLogin,
  githubLogin,
  forgotPassword,
  resetPassword,
  changePassword,
  logout,
  enableTwoFA,
  verifyTwoFA,
  disableTwoFA,
};