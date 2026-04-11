const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const userSchema = new mongoose.Schema({
  email: {
    type: String,
    required: [true, "Email is required"],
    unique: true,
    lowercase: true,
    trim: true,
    maxLength: 255,
  },
  password: {
    type: String,
    required: function () {
      return this.authProvider === "local";
    },
    select: false,
  },
  firstName: {
    type: String,
    required: [true, "First name is required"],
    trim: true,
    maxLength: 50,
  },
  lastName: {
    type: String,
    required: [true, "Last name is required"],
    trim: true,
    maxLength: 50,
  },
  phone: {
    type: String,
    trim: true,
    maxLength: 20,
  },
  role: {
    type: String,
    enum: ["user", "admin"],
    default: "user",
  },
  authProvider: {
    type: String,
    enum: ["local", "google", "github"],
    default: "local",
    select: false,
  },
  googleId: {
    type: String,
    unique: true,
    sparse: true,
    select: false,
  },
  githubId: {
    type: String,
    unique: true,
    sparse: true,
    select: false,
  },
  isVerified: {
    type: Boolean,
    default: false,
  },
  emailVerificationToken: {
    type: String,
    select: false,
  },
  emailVerificationExpires: {
    type: Date,
    select: false,
  },
  passwordResetToken: {
    type: String,
    select: false,
  },
  passwordResetExpires: {
    type: Date,
    select: false,
  },
  isEnable2FA: {
    type: Boolean,
    default: false,
  },
  secrets2FA: {
    type: String,
    default: null,
  },
  is2faVerified: {
    type: Boolean,
    default: false,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
  lastLoginAt: {
    type: Date,
  },
  stats: {
    points: {
      type: Number,
      default: 0,
    },
    badges: {
      type: [String],
      default: [],
    },
    streak: {
      type: Number,
      default: 0,
    },
    lastActivityDate: {
      type: Date,
      default: null,
    },
    reviewCount: {
      type: Number,
      default: 0,
    },
    photoCount: {
      type: Number,
      default: 0,
    },
    helpfulVotes: {
      type: Number,
      default: 0,
    },
    communityPosts: {
      type: Number,
      default: 0,
    },
    diverseNeedsReviewed: {
      type: Number,
      default: 0,
    },
  },
  profile: {
    avatar: String,
    avatarFileId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "uploads.files",
    },
  },
  accessibilityNeeds: {
    type: [String],
    enum: ["wheelchair", "visual", "hearing", "cognitive"],
    default: [],
  }
},
  {
    timestamps: true,
  }
);

// Hash the password before saving the user
userSchema.pre("save", async function () {
  if (!this.isModified("password")) {
    return;
  }

  try {
    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
  } catch (error) {
    throw error;
  }
});

// Method to compare entered password with hashed password
userSchema.methods.matchPassword = async function (enteredPassword) {
  return await bcrypt.compare(enteredPassword, this.password);
};

const User = mongoose.model("User", userSchema);

module.exports = User;