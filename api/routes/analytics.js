const express = require("express");
const mongoose = require("mongoose");

const { Project } = require("../models");
const { authenticate } = require("../middleware/auth");
const { getProjectAnalytics } = require("../services/analytics");

const router = express.Router();

router.use(authenticate);

router.get("/:projectId/analytics", async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.projectId)) {
    return res.status(404).json({ error: "Project not found" });
  }

  const project = await Project.findOne({
    _id: req.params.projectId,
    owner: req.user._id
  }).lean();

  if (!project) {
    return res.status(404).json({ error: "Project not found" });
  }

  const analytics = await getProjectAnalytics(project._id, req.query.range);
  return res.status(200).json(analytics);
});

module.exports = router;
