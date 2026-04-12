const User = require("../models/User");
const {
  generateAccessToken,
  generateRefreshToken,
  verifyRefreshToken,
  emailVerificationToken,
  passwordResetToken,
} = require("../config/token");
const AppError = require("../utils/AppError");
const { withGamification, awardBadge, awardPoints } = require('../utils/gamification');
const emailUtil = require("../utils/email");
const { verifyEmailTemplate } = require("../utils/templates/emailTemplates");
const crypto = require("crypto");
const axios = require("axios");

// two-factor dependencies
const OTPAuth = require("otpauth");
const QRCode = require("qrcode");
const { encode } = require("hi-base32");

const refreshToken = async (refreshToken) => {
  if (!refreshToken) {
    throw new AppError("Refresh token is required", 400);
  }

  try {
    const decoded = verifyRefreshToken(refreshToken);

    const user = await User.findById(decoded.id);
    if (!user) {
      throw new AppError("User not found", 404);
    }

    const newAccessToken = generateAccessToken(user);
    const newRefreshToken = generateRefreshToken(user);

    return {
      user: withGamification({
        id: user._id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        role: user.role,
        isVerified: user.isVerified,
        profile: {
          avatar: user.profile?.avatar || null,
        },
        stats: user.stats || {},
      }),
      accessToken: newAccessToken,
      refreshToken: newRefreshToken,
    };
  } catch (error) {
    throw new AppError("Invalid or expired refresh token", 401);
  }
};

// verify an email address using the token that was sent to the user
const verifyEmail = async (token) => {
  if (!token) {
    throw new AppError("Verification token is required", 400);
  }

  const hashed = crypto.createHash("sha256").update(token).digest("hex");
  const user = await User.findOne({
    emailVerificationToken: hashed,
    emailVerificationExpires: { $gt: Date.now() },
  });

  if (!user) {
    throw new AppError("Invalid or expired verification token", 400);
  }

  user.isVerified = true;
  user.emailVerificationToken = undefined;
  user.emailVerificationExpires = undefined;
  await user.save({ validateBeforeSave: false });

  return { success: true };
};

// verify Google ID token by calling Google's tokeninfo endpoint
const verifyGoogleIdToken = async (idToken) => {
  try {
    const response = await axios.get(
      "https://oauth2.googleapis.com/tokeninfo",
      { params: { id_token: idToken } }
    );
    return response.data; // contains email, email_verified, name, given_name, family_name, sub, etc.
  } catch (err) {
    throw new AppError("Invalid Google ID token", 401);
  }
};

const register = async (userData) => {
  const { email, password, firstName, lastName } = userData;

  if (!email || !password || !firstName || !lastName) {
    throw new AppError("All fields are required", 400);
  }

  const existingUser = await User.findOne({ email });
  if (existingUser) {
    throw new AppError("Email already in use", 409);
  }

  const user = await User.create({
    email,
    password,
    firstName,
    lastName,
  });

  // generate and persist email verification token
  const { token: verificationToken, hash } = emailVerificationToken();
  user.emailVerificationToken = hash;
  user.emailVerificationExpires = Date.now() + 24 * 60 * 60 * 1000; // 24 hours
  await user.save({ validateBeforeSave: false });

  // build verification URL
  const baseUrl = process.env.CLIENT_URL || process.env.API_URL;
  const verificationPath = process.env.CLIENT_URL ? "/verify-email" : "/auth/verify-email";
  const verificationURL = `${baseUrl}${verificationPath}?token=${verificationToken}`;

  // send email notification
  try {
    await emailUtil.sendEmail({
      to: user.email,
      subject: "Please verify your email address",
      html: verifyEmailTemplate(verificationURL),
    });
  } catch (err) {
    // log but don't block registration; user can request resend later
    console.error("failed to send verification email", err.message);
  }

  // Award welcome badges
  await awardBadge(user._id, "welcome_badge");
  await awardBadge(user._id, 'Welcome Explorer');

  const accessToken = generateAccessToken(user);
  const refreshToken = generateRefreshToken(user);

  console.log(`New user registered: ${user.email} (ID: ${user._id})`);

  return {
    user: withGamification({
      id: user._id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      role: user.role,
      isVerified: user.isVerified,
      profile: {
        avatar: user.profile?.avatar || null,
      },
      stats: user.stats || {},
    }),
    accessToken,
    refreshToken,
  };
};

const login = async (email, password) => {
  if (!email || !password) {
    throw new AppError("Email and password are required", 400);
  }

  const user = await User.findOne({ email }).select("+password");
  if (!user) {
    throw new AppError("Invalid email or password", 401);
  }

  if (!user.password) {
    throw new AppError("This account was created using Social Login. Please log in with Google/GitHub or reset your password.", 401);
  }

  const isMatch = await user.matchPassword(password);
  if (!isMatch) {
    throw new AppError("Invalid email or password", 401);
  }

  if (!user.isVerified) {
    throw new AppError("Please verify your email to login", 403);
  }

  // update last login timestamp regardless of 2FA state
  user.lastLoginAt = new Date();
  await user.save({ validateBeforeSave: false });

  // handle 2FA
  if (user.isEnable2FA) {
    // first-time setup: flag is true but secret missing
    if (!user.secrets2FA) {
      // generate secret and save
      const buffer = crypto.randomBytes(15);
      const base32_secret = encode(buffer).replace(/=/g, "").substring(0, 24);
      await User.findByIdAndUpdate(user._id, { secrets2FA: base32_secret });

      const totp = new OTPAuth.TOTP({
        issuer: process.env.APP_NAME || "access-map",
        label: user.email,
        algorithm: "SHA1",
        digits: 6,
        secret: base32_secret,
      });

      const otpauth_url = totp.toString();
      let qrCodeData;
      try {
        qrCodeData = await QRCode.toDataURL(otpauth_url);
      } catch (err) {
        throw new AppError("Error generating QR code", 500);
      }

      return {
        status: "success",
        message: "2FA setup required",
        data: {
          userId: user._id,
          requireSetup: true,
          qr_code: qrCodeData,
          secret: base32_secret,
        },
      };
    }

    // secret already exists; require user to verify token
    return {
      status: "success",
      message: "Password verified, 2FA required",
      data: {
        userId: user._id,
        require2fa: true,
      },
    };
  }

  user.lastLoginAt = new Date();
  await user.save({ validateBeforeSave: false });
  await awardPoints(user._id, 'daily_login');

  const accessToken = generateAccessToken(user);
  const refreshToken = generateRefreshToken(user);

  console.log(`User logged in: ${user.email} (ID: ${user._id})`);

  return {
    user: withGamification({
      id: user._id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      role: user.role,
      profile: {
        avatar: user.profile?.avatar || null,
      },
      stats: user.stats || {},
    }),
    accessToken,
    refreshToken,
  };
};

// Google sign-in/sign-up workflow
const googleLogin = async (idToken) => {
  if (!idToken) {
    throw new AppError("Google ID token is required", 400);
  }

  const payload = await verifyGoogleIdToken(idToken);

  //Email Verification Check
  if (!payload.email || (payload.email_verified !== 'true' && payload.email_verified !== true)) {
    throw new AppError("Google account email not verified", 400);
  }

  // Find by Google ID first, then fallback to email
  let user = await User.findOne({ 
    $or: [{ googleId: payload.sub }, { email: payload.email }] 
  });

  if (!user) {
    // New User Creation
    user = await User.create({
      email: payload.email,
      googleId: payload.sub, // Store the unique Google ID
      firstName: payload.given_name || payload.name || '',
      lastName: payload.family_name || '',
      isVerified: true, // Google users are pre-verified
      authProvider: 'google'
    });
    console.log(`New user registered via Google: ${user.email} (ID: ${user._id})`);
  } else {
    // Existing User: Update fields if necessary
    if (!user.googleId) user.googleId = payload.sub;
    if (!user.isVerified) user.isVerified = true; // Google just verified them
    if (!user.authProvider) user.authProvider = 'google';
    console.log(`Existing user logged in via Google: ${user.email} (ID: ${user._id})`);
  }

  user.lastLoginAt = new Date();
  await user.save({ validateBeforeSave: false });

  await awardPoints(user._id, 'daily_login');

  // Generate tokens
  const accessToken = generateAccessToken(user);
  const refreshToken = generateRefreshToken(user);

  if (!user.stats?.badges?.includes('Welcome Explorer')) {
    await awardBadge(user._id, 'Welcome Explorer');
  }

  return {
    user: withGamification({
      id: user._id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      role: user.role,
      isVerified: user.isVerified,
      profile: {
        avatar: user.profile?.avatar || null,
      },
      stats: user.stats || {},
    }),
    accessToken,
    refreshToken,
  };
};

const getGithubAccessToken = async (code, redirectUri) => {
  const clientId = process.env.GITHUB_CLIENT_ID;
  const clientSecret = process.env.GITHUB_CLIENT_SECRET;
  const githubRedirectUri = redirectUri || process.env.GITHUB_REDIRECT_URI;

  if (!clientId || !clientSecret || !githubRedirectUri) {
    throw new AppError("GitHub OAuth is not configured", 500);
  }

  try {
    const response = await axios.post(
      "https://github.com/login/oauth/access_token",
      {
        client_id: clientId,
        client_secret: clientSecret,
        code,
        redirect_uri: githubRedirectUri,
      },
      {
        headers: { Accept: "application/json" },
      }
    );

    return response.data;
  } catch (error) {
    throw new AppError("Unable to exchange GitHub code for access token", 401);
  }
};

const fetchGithubProfile = async (accessToken) => {
  try {
    const [profileResponse, emailsResponse] = await Promise.all([
      axios.get("https://api.github.com/user", {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          Accept: "application/vnd.github.v3+json",
        },
      }),
      axios.get("https://api.github.com/user/emails", {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          Accept: "application/vnd.github.v3+json",
        },
      }),
    ]);

    const profile = profileResponse.data || {};
    const emails = Array.isArray(emailsResponse.data) ? emailsResponse.data : [];
    const primaryEmail = emails.find((item) => item.primary && item.verified)?.email
      || emails.find((item) => item.verified)?.email
      || profile.email;

    if (!primaryEmail) {
      throw new AppError("GitHub account email not available or verified", 400);
    }

    const fullName = profile.name ? profile.name.trim() : "";
    const [firstName, ...rest] = fullName ? fullName.split(" ") : [profile.login || ""];
    const lastName = rest.join(" ");

    return {
      id: profile.id?.toString(),
      email: primaryEmail,
      firstName: firstName || profile.login || "",
      lastName: lastName || "",
      avatar: profile.avatar_url || null,
      githubLogin: profile.login || null,
    };
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }
    throw new AppError("Unable to load GitHub profile", 401);
  }
};

const githubLogin = async (code, redirectUri) => {
  if (!code) {
    throw new AppError("GitHub authorization code is required", 400);
  }

  const tokenResult = await getGithubAccessToken(code, redirectUri);
  const githubToken = tokenResult.access_token;

  if (!githubToken) {
    throw new AppError("Invalid GitHub authorization code", 401);
  }

  const profile = await fetchGithubProfile(githubToken);

  let user = await User.findOne({
    $or: [{ githubId: profile.id }, { email: profile.email }],
  });

  if (!user) {
    user = await User.create({
      email: profile.email,
      githubId: profile.id,
      firstName: profile.firstName,
      lastName: profile.lastName,
      isVerified: true,
      authProvider: "github",
    });
    console.log(`New user registered via GitHub: ${user.email} (ID: ${user._id})`);
  } else {
    if (!user.githubId) user.githubId = profile.id;
    if (!user.isVerified) user.isVerified = true;
    if (!user.authProvider) user.authProvider = "github";
    if (!user.firstName && profile.firstName) user.firstName = profile.firstName;
    if (!user.lastName && profile.lastName) user.lastName = profile.lastName;
    console.log(`Existing user logged in via GitHub: ${user.email} (ID: ${user._id})`);
  }

  user.lastLoginAt = new Date();
  await user.save({ validateBeforeSave: false });

  const accessToken = generateAccessToken(user);
  const refreshToken = generateRefreshToken(user);

  return {
    user: withGamification({
      id: user._id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      role: user.role,
      profile: {
        avatar: user.profile?.avatar || null,
      },
      stats: user.stats || {},
    }),
    accessToken,
    refreshToken,
  };
};

// begin forgot password flow by emailing a reset link
const forgotPassword = async (email) => {
  if (!email) {
    throw new AppError("Email is required", 400);
  }

  const user = await User.findOne({ email });
  if (!user) {
    return { success: true };
  }

  // generate reset token and save hashed copy
  const { token: resetToken, hash } = passwordResetToken();
  user.passwordResetToken = hash;
  user.passwordResetExpires = Date.now() + 60 * 60 * 1000; // 1 hour
  await user.save({ validateBeforeSave: false });

  const baseUrl = process.env.CLIENT_URL || process.env.API_URL;
  const resetURL = `${baseUrl}/reset-password?token=${resetToken}`;

  try {
    await emailUtil.sendEmail({
      to: user.email,
      subject: "Password Reset Request",
      html: require("../utils/templates/emailTemplates").resetPasswordTemplate(resetURL),
    });
  } catch (err) {
    console.error("failed to send password reset email", err.message);
  }

  return { success: true };
};

// complete reset using token and new password
const resetPassword = async (token, newPassword) => {
  if (!token || !newPassword) {
    throw new AppError("Token and new password are required", 400);
  }

  const hashed = crypto.createHash("sha256").update(token).digest("hex");
  const user = await User.findOne({
    passwordResetToken: hashed,
    passwordResetExpires: { $gt: Date.now() },
  }).select("+password");

  if (!user) {
    throw new AppError("Invalid or expired password reset token", 400);
  }

  user.password = newPassword;
  user.passwordResetToken = undefined;
  user.passwordResetExpires = undefined;
  await user.save(); // pre-save hook will hash password

  return { success: true };
};

// two-factor authentication helpers
const enableTwoFA = async (userId) => {
  const user = await User.findById(userId);
  if (!user) {
    throw new AppError("User not found", 404);
  }

  // generate new secret and store (not enabling yet)
  const buffer = crypto.randomBytes(15);
  const base32_secret = encode(buffer).replace(/=/g, "").substring(0, 24);
  await User.findByIdAndUpdate(userId, { secrets2FA: base32_secret, is2faVerified: false });

  const totp = new OTPAuth.TOTP({
    issuer: process.env.APP_NAME || "access-map",
    label: user.email,
    algorithm: "SHA1",
    digits: 6,
    secret: base32_secret,
  });

  const otpauth_url = totp.toString();
  let qrCodeData;
  try {
    qrCodeData = await QRCode.toDataURL(otpauth_url);
  } catch (err) {
    throw new AppError("Error generating QR code", 500);
  }

  return { qr_code: qrCodeData, secret: base32_secret };
};

const verifyTwoFA = async (userId, token, fromSettings = false) => {
  if (!userId || !token) {
    throw new AppError("User ID and token are required", 400);
  }

  const user = await User.findById(userId);
  if (!user || !user.secrets2FA) {
    throw new AppError("2FA not set up for this user", 400);
  }

  const totp = new OTPAuth.TOTP({
    issuer: process.env.APP_NAME || "access-map",
    label: user.email,
    algorithm: "SHA1",
    digits: 6,
    secret: user.secrets2FA,
  });

  const isValid = totp.validate({ token, window: 1 });
  if (isValid === null) {
    throw new AppError("Invalid or expired 2FA token", 401);
  }

  if (fromSettings) {
    // finalize setup
    await User.findByIdAndUpdate(userId, { isEnable2FA: true, is2faVerified: true });
    return { status: "success", message: "2FA enabled and verified successfully" };
  }

  // login verification
  await User.findByIdAndUpdate(userId, { is2faVerified: true });
  const accessToken = generateAccessToken(user);
  const refreshToken = generateRefreshToken(user);

  return {
    status: "success",
    message: "2FA verified successfully",
    data: {
      token: accessToken,
      refreshToken,
      user: {
        id: user._id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        role: user.role,
      },
    },
  };
};

const disableTwoFA = async (userId, password) => {
  if (!userId || !password) {
    throw new AppError("User ID and password are required", 400);
  }
  const user = await User.findById(userId).select("+password");
  if (!user) {
    throw new AppError("User not found", 404);
  }
  const isMatch = await user.matchPassword(password);
  if (!isMatch) {
    throw new AppError("Invalid password", 401);
  }
  user.isEnable2FA = false;
  user.secrets2FA = null;
  user.is2faVerified = false;
  await user.save({ validateBeforeSave: false });
  return { status: "success" };
};

// change password for authenticated user
const changePassword = async (userId, currentPassword, newPassword) => {
  if (!userId || !currentPassword || !newPassword) {
    throw new AppError("All parameters are required", 400);
  }

  const user = await User.findById(userId).select("+password");
  if (!user) {
    throw new AppError("User not found", 404);
  }

  const isMatch = await user.matchPassword(currentPassword);
  if (!isMatch) {
    throw new AppError("Current password is incorrect", 401);
  }

  if (currentPassword === newPassword) {
    throw new AppError("New password cannot be the same as the old one", 400);
  }

  user.password = newPassword;
  await user.save(); // pre-save hook hashes
  return { success: true };
};

module.exports = {
  refreshToken,
  register,
  login,
  verifyEmail,
  googleLogin,
  githubLogin,
  verifyGoogleIdToken,
  forgotPassword,
  resetPassword,
  changePassword,
  enableTwoFA,
  verifyTwoFA,
  disableTwoFA,
};