
const express = require("express");
const mongoose = require("mongoose");

const { Project, Issue, Event } = require("../models");
const { authenticate } = require("../middleware/auth");
const {
  generateApiKey,
  hashApiKey
} = require("../services/apiKey");

const router = express.Router();

router.use(authenticate);

async function findOwnedProject(projectId, userId) {
  if (!mongoose.isValidObjectId(projectId)) {
    return null;
  }

  return Project.findOne({
    _id: projectId,
    owner: userId
  });
}

// Create a project.
router.post("/", async (req, res) => {
  const { name } = req.body || {};

  if (
    typeof name !== "string" ||
    !name.trim() ||
    name.trim().length > 100
  ) {
    return res.status(400).json({
      error: "Project name must be between 1 and 100 characters"
    });
  }

  const apiKey = generateApiKey();

  const project = await Project.create({
    owner: req.user._id,
    name: name.trim(),
    apiKeyHash: hashApiKey(apiKey),
    apiKeyPrefix: apiKey.slice(0, 12)
  });

  return res.status(201).json({
    message: "Project created successfully",
    project: {
      id: project._id,
      name: project.name,
      status: project.status,
      createdAt: project.createdAt
    },
    ingestKey: apiKey
  });
});

// List projects belonging to the logged-in user.
router.get("/", async (req, res) => {
  const projects = await Project.find({
    owner: req.user._id
  }).select("name status apiKeyPrefix createdAt");

  return res.status(200).json({ projects });
});

// Rotate the project's ingestion key.
router.post("/:projectId/rotate-key", async (req, res) => {
  const project = await findOwnedProject(
    req.params.projectId,
    req.user._id
  );

  if (!project) {
    return res.status(404).json({
      error: "Project not found"
    });
  }

  const apiKey = generateApiKey();

  project.apiKeyHash = hashApiKey(apiKey);
  project.apiKeyPrefix = apiKey.slice(0, 12);

  await project.save();

  return res.status(200).json({
    message: "Ingestion key rotated successfully",
    ingestKey: apiKey
  });
});

// Retrieve a project.
router.get("/:projectId", async (req, res) => {
  const project = await findOwnedProject(
    req.params.projectId,
    req.user._id
  );

  if (!project) {
    return res.status(404).json({
      error: "Project not found"
    });
  }

  return res.status(200).json({
    project: {
      id: project._id,
      name: project.name,
      status: project.status,
      apiKeyPrefix: project.apiKeyPrefix,
      createdAt: project.createdAt
    }
  });
});

// Delete a project and its data.
router.delete("/:projectId", async (req, res) => {
  const project = await findOwnedProject(
    req.params.projectId,
    req.user._id
  );

  if (!project) {
    return res.status(404).json({
      error: "Project not found"
    });
  }

  await Promise.all([
    Event.deleteMany({ projectId: project._id }),
    Issue.deleteMany({ projectId: project._id })
  ]);

  await project.deleteOne();

  return res.status(200).json({
    message: "Project and associated data deleted"
  });
});

module.exports = router;
