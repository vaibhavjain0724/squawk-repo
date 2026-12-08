const express = require("express");
const { User, Project, Issue } = require("../models");
const { authenticate } = require("../middleware/auth");
const { requireDeveloperAccess } = require("../middleware/adminAuth");

const router = express.Router();

router.use(authenticate);
router.use(requireDeveloperAccess);

router.get("/overview", async (_req, res) => {
  const [users, projects, totalIssues] = await Promise.all([
    User.find({})
      .select("email role createdAt")
      .sort({ createdAt: -1 })
      .lean(),
    Project.find({})
      .select("name owner status apiKeyPrefix browserKeyPrefix createdAt")
      .populate("owner", "email")
      .sort({ createdAt: -1 })
      .lean(),
    Issue.countDocuments({})
  ]);

  const projectCountsByOwner = new Map();
  for (const proj of projects) {
    const ownerId = proj.owner?._id ? String(proj.owner._id) : String(proj.owner);
    projectCountsByOwner.set(ownerId, (projectCountsByOwner.get(ownerId) || 0) + 1);
  }

  const formattedUsers = users.map((u) => ({
    id: u._id,
    email: u.email,
    role: u.role,
    createdAt: u.createdAt,
    projectCount: projectCountsByOwner.get(String(u._id)) || 0
  }));

  const formattedKeys = projects.map((p) => ({
    id: p._id,
    projectName: p.name,
    ownerEmail: p.owner?.email || "Unknown",
    status: p.status,
    serverKeyPrefix: p.apiKeyPrefix,
    browserKeyPrefix: p.browserKeyPrefix || null,
    hasBrowserKey: Boolean(p.browserKeyPrefix),
    createdAt: p.createdAt
  }));

  return res.status(200).json({
    stats: {
      totalUsers: formattedUsers.length,
      totalProjects: formattedKeys.length,
      activeServerKeys: formattedKeys.filter((k) => k.status === "active").length,
      activeBrowserKeys: formattedKeys.filter(
        (k) => k.status === "active" && k.hasBrowserKey
      ).length,
      totalIssues
    },
    users: formattedUsers,
    keys: formattedKeys
  });
});

module.exports = router;
