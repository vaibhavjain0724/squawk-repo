
const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 254
    },
    passwordHash: {
      type: String,
      required: true,
      select: false
    },
    role: {
      type: String,
      enum: ["user", "admin"],
      default: "user"
    }
  },
  { timestamps: true }
);

const projectSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true
    },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100
    },
    apiKeyHash: {
      type: String,
      required: true,
      unique: true,
      select: false
    },
    apiKeyPrefix: {
      type: String,
      required: true
    },
    status: {
      type: String,
      enum: ["active", "disabled"],
      default: "active"
    },
    browserKeyHash: {
      type: String,
      unique: true,
      sparse: true,
      select: false
    },

    browserKeyPrefix: {
      type: String
    }
  },
  { timestamps: true }
);

const issueSchema = new mongoose.Schema(
  {
    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Project",
      required: true
    },
    fingerprint: {
      type: String,
      required: true
    },
    fingerprintVersion: {
      type: Number,
      default: 1
    },
    title: {
      type: String,
      required: true
    },
    type: {
      type: String,
      required: true
    },
    status: {
      type: String,
      enum: ["open", "resolved", "ignored"],
      default: "open"
    },
    firstSeen: {
      type: Date,
      required: true
    },
    lastSeen: {
      type: Date,
      required: true
    },
    count: {
      type: Number,
      default: 0,
      min: 0
    }
  },
  { timestamps: true }
);

issueSchema.index(
  { projectId: 1, fingerprint: 1 },
  { unique: true }
);

issueSchema.index({ projectId: 1, lastSeen: -1 });

const eventSchema = new mongoose.Schema(
  {
    eventId: {
      type: String,
      required: true
    },
    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Project",
      required: true
    },
    issueId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Issue",
      required: true
    },
    type: {
      type: String,
      required: true
    },
    message: {
      type: String,
      required: true
    },
    stack: {
      type: String,
      default: null
    },
    url: {
      type: String,
      default: null
    },
    environment: {
      type: String,
      default: "development"
    },
    release: {
      type: String,
      default: null
    },
    timestamp: {
      type: Date,
      required: true
    },
    receivedAt: {
      type: Date,
      required: true,
      default: Date.now
    },
    user: {
      type: mongoose.Schema.Types.Mixed,
      default: null
    },
    context: {
      type: mongoose.Schema.Types.Mixed,
      default: null
    }
  },
  { timestamps: true }
);

// The same event must never be counted twice in one project.
eventSchema.index(
  { projectId: 1, eventId: 1 },
  { unique: true }
);

eventSchema.index({ issueId: 1, receivedAt: -1 });

const User = mongoose.model("User", userSchema);
const Project = mongoose.model("Project", projectSchema);
const Issue = mongoose.model("Issue", issueSchema);
const Event = mongoose.model("Event", eventSchema);

module.exports = {
  User,
  Project,
  Issue,
  Event
};
