
const { Project } = require("../models");
const { hashApiKey } = require("../services/apiKey");

async function authenticateIngestion(req, res, next) {
  try {
    const apiKey = req.get("X-Squawk-Key");

    if (!apiKey || typeof apiKey !== "string") {
      return res.status(401).json({
        error: "Invalid or missing ingestion credential"
      });
    }

    const apiKeyHash = hashApiKey(apiKey);

    const project = await Project.findOne({
      apiKeyHash
    });

    if (!project) {
      return res.status(401).json({
        error: "Invalid or missing ingestion credential"
      });
    }

    if (project.status !== "active") {
      return res.status(403).json({
        error: "Project is disabled"
      });
    }

    req.project = project;

    next();
  } catch (error) {
    next(error);
  }
}

module.exports = { authenticateIngestion };
