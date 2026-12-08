
const express = require("express");
const mongoose = require("mongoose");

const { Project, Issue, Event } = require("../models");
const { authenticate } = require("../middleware/auth");
const {
  ISSUES_TTL_SECONDS,
  getJson,
  setJson,
  getProjectCacheVersion,
  invalidateProjectCache,
  issuesListKey,
  issueDetailKey
} = require("../services/cache");

const router = express.Router();

router.use(authenticate);

async function getOwnedProject(projectId, userId) {
  if (!mongoose.isValidObjectId(projectId)) return null;

  return Project.findOne({
    _id: projectId,
    owner: userId
  });
}

// List issues in a project.
router.get("/:projectId/issues", async (req, res) => {
  const project = await getOwnedProject(
    req.params.projectId,
    req.user._id
  );

  if (!project) {
    return res.status(404).json({ error: "Project not found" });
  }

  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(
    100,
    Math.max(1, Number.parseInt(req.query.limit, 10) || 20)
  );

  const statusFilter = ["open", "resolved", "ignored"].includes(req.query.status)
    ? req.query.status
    : null;

  const cacheVersion = await getProjectCacheVersion(project._id);
  const cacheKey = issuesListKey(
    project._id,
    cacheVersion,
    statusFilter,
    page,
    limit
  );
  const cached = await getJson(cacheKey);
  if (cached) {
    return res.status(200).json(cached);
  }

  const filter = { projectId: project._id };

  if (statusFilter) {
    filter.status = statusFilter;
  }

  const [issues, total] = await Promise.all([
    Issue.find(filter)
      .sort({ lastSeen: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),

    Issue.countDocuments(filter)
  ]);

  const payload = {
    issues,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit)
    }
  };
  await setJson(cacheKey, payload, ISSUES_TTL_SECONDS);

  return res.status(200).json(payload);
});

// Issue details and recent events.
router.get("/:projectId/issues/:issueId", async (req, res) => {
  const project = await getOwnedProject(
    req.params.projectId,
    req.user._id
  );

  if (!project) {
    return res.status(404).json({ error: "Project not found" });
  }

  if (!mongoose.isValidObjectId(req.params.issueId)) {
    return res.status(404).json({ error: "Issue not found" });
  }

  const cacheVersion = await getProjectCacheVersion(project._id);
  const cacheKey = issueDetailKey(project._id, cacheVersion, req.params.issueId);
  const cached = await getJson(cacheKey);
  if (cached) {
    return res.status(200).json(cached);
  }

  const issue = await Issue.findOne({
    _id: req.params.issueId,
    projectId: project._id
  }).lean();

  if (!issue) {
    return res.status(404).json({ error: "Issue not found" });
  }

  const events = await Event.find({
    issueId: issue._id,
    projectId: project._id
  })
    .sort({ receivedAt: -1 })
    .limit(20)
    .lean();

  const payload = { issue, events };
  await setJson(cacheKey, payload, ISSUES_TTL_SECONDS);

  return res.status(200).json(payload);
});

// Change Issue status.
router.patch("/:projectId/issues/:issueId", async (req, res) => {
  const project = await getOwnedProject(
    req.params.projectId,
    req.user._id
  );

  if (!project) {
    return res.status(404).json({ error: "Project not found" });
  }

  if (!mongoose.isValidObjectId(req.params.issueId)) {
    return res.status(404).json({ error: "Issue not found" });
  }

  const { status } = req.body || {};

  if (!["open", "resolved", "ignored"].includes(status)) {
    return res.status(400).json({
      error: "Status must be open, resolved, or ignored"
    });
  }

  const issue = await Issue.findOneAndUpdate(
    {
      _id: req.params.issueId,
      projectId: project._id
    },
    { $set: { status } },
    { new: true, runValidators: true }
  );

  if (!issue) {
    return res.status(404).json({ error: "Issue not found" });
  }

  await invalidateProjectCache(project._id);

  return res.status(200).json({ issue });
});

module.exports = router;
