
const express = require("express");
const mongoose = require("mongoose");

const { Project, Issue, Event } = require("../models");
const { authenticate } = require("../middleware/auth");
const {
  generateApiKey,
  generateBrowserKey,
  hashApiKey
} = require("../services/apiKey");
const {
  PROJECTS_TTL_SECONDS,
  getJson,
  setJson,
  invalidateUserProjectsCache,
  invalidateProjectCache,
  userProjectsKey
} = require("../services/cache");

const router = express.Router();

router.use(authenticate);

async function findOwnedProject(projectId, userId) {
  if (!mongoose.isValidObjectId(projectId)) {
    return null;
  }

  return Project.findOne({
    _id: projectId,
    owner: userId
  }).select("+browserKeyHash");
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

  await invalidateUserProjectsCache(req.user._id);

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
 
router.get("/", async (req, res) => {
  const cacheKey = userProjectsKey(req.user._id);
  const cached = await getJson(cacheKey);
  if (cached) {
    return res.status(200).json(cached);
  }

  const projects = await Project.find({
    owner: req.user._id
  }).select("name status apiKeyPrefix browserKeyPrefix createdAt").lean();

  const payload = { projects };
  await setJson(cacheKey, payload, PROJECTS_TTL_SECONDS);

  return res.status(200).json(payload);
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
  await invalidateUserProjectsCache(req.user._id);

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
      browserKeyPrefix: project.browserKeyPrefix,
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
  await Promise.all([
    invalidateUserProjectsCache(req.user._id),
    invalidateProjectCache(project._id)
  ]);

  return res.status(200).json({
    message: "Project and associated data deleted"
  });
});

// Generate a browser ingestion key.
router.post("/:projectId/browser-key", async (req, res) => {
  const project = await findOwnedProject(
    req.params.projectId,
    req.user._id
  );

  if (!project) {
    return res.status(404).json({
      error: "Project not found"
    });
  }
  // Do not silently replace an existing browser key.
  if (project.browserKeyHash) {
    return res.status(409).json({
      error: "A browser key already exists. Rotate it instead."
    });
  }

  const browserKey = generateBrowserKey();

  project.browserKeyHash = hashApiKey(browserKey);
  project.browserKeyPrefix = browserKey.slice(0, 15);

  await project.save();
  await invalidateUserProjectsCache(req.user._id);

  return res.status(201).json({
    message: "Browser key generated successfully",
    browserKey
  });
});

// Rotate the browser ingestion key.
router.post("/:projectId/rotate-browser-key", async (req, res) => {
  const project = await findOwnedProject(
    req.params.projectId,
    req.user._id
  );

  if (!project) {
    return res.status(404).json({
      error: "Project not found"
    });
  }

  const browserKey = generateBrowserKey();

  project.browserKeyHash = hashApiKey(browserKey);
  project.browserKeyPrefix = browserKey.slice(0, 15);

  await project.save();
  await invalidateUserProjectsCache(req.user._id);

  return res.status(200).json({
    message: "Browser key rotated successfully",
    browserKey
  });
});

// Revoke the browser ingestion key.
router.delete("/:projectId/browser-key", async (req, res) => {
  const project = await findOwnedProject(
    req.params.projectId,
    req.user._id
  );

  if (!project) {
    return res.status(404).json({
      error: "Project not found"
    });
  }

  project.browserKeyHash = undefined;
  project.browserKeyPrefix = undefined;

  await project.save();
  await invalidateUserProjectsCache(req.user._id);

  return res.status(200).json({
    message: "Browser key revoked successfully"
  });
});

module.exports = router;
