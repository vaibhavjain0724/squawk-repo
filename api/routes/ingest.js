
const express = require("express");

const { authenticateIngestion } =
  require("../middleware/ingestAuth");
const { rateLimitIngestion } = require("../middleware/rateLimit");

const { scrubEvent } = require("../services/scrub");
const { ingestEvent } = require("../services/ingestionService");
const { invalidateProjectCache } = require("../services/cache");
const { recordErrorMetric } = require("../services/analytics");
const { enqueueEvent } = require("../services/eventStream");

const router = express.Router();

router.post(
  "/ingest",
  authenticateIngestion,
  rateLimitIngestion,
  async (req, res) => {
    const {
      eventId,
      type,
      message,
      stack,
      url,
      environment,
      release,
      timestamp,
      user,
      context
    } = req.body || {};

    if (
      typeof eventId !== "string" ||
      !eventId.trim() ||
      eventId.length > 128 ||
      typeof type !== "string" ||
      !type.trim() ||
      type.length > 100 ||
      typeof message !== "string" ||
      !message.trim() ||
      message.length > 5000
    ) {
      return res.status(400).json({
        error: "Invalid event payload"
      });
    }

    if (
      (stack != null && typeof stack !== "string") ||
      (url != null && typeof url !== "string") ||
      (environment != null && typeof environment !== "string") ||
      (release != null && typeof release !== "string") ||
      (user != null && (
        typeof user !== "object" ||
        Array.isArray(user)
      )) ||
      (context != null && (
        typeof context !== "object" ||
        Array.isArray(context)
      ))
    ) {
      return res.status(400).json({
        error: "Invalid event fields"
      });
    }

    const eventTimestamp = new Date(timestamp);

    if (
      typeof timestamp !== "string" ||
      !Number.isFinite(eventTimestamp.getTime())
    ) {
      return res.status(400).json({
        error: "Invalid event timestamp"
      });
    }

    if (
      (stack && stack.length > 20000) ||
      (url && url.length > 2000) ||
      (environment && environment.length > 100) ||
      (release && release.length > 100)
    ) {
      return res.status(400).json({
        error: "Event field exceeds maximum length"
      });
    }

    const event = scrubEvent({
      eventId: eventId.trim(),
      type: type.trim(),
      message: message.trim(),
      stack: stack || null,
      url: url || null,
      environment: environment || "development",
      release: release || null,
      timestamp: eventTimestamp.toISOString(),
      user: user || null,
      context: context || null
    });

    const queued = await enqueueEvent({
      projectId: req.project._id,
      event,
      credentialType: req.credentialType
    });

    if (queued.queued) {
      return res.status(202).json({
        message: "Event queued",
        queued: true,
        streamId: queued.streamId
      });
    }

    const result = await ingestEvent(
      req.project._id,
      event
    );

    if (!result.duplicate) {
      await recordErrorMetric({
        projectId: req.project._id,
        issueId: result.issueId,
        event,
        credentialType: req.credentialType
      });
    }

    await invalidateProjectCache(req.project._id);

    return res.status(202).json({
      message: "Event accepted",
      issueId: result.issueId,
      duplicate: result.duplicate
    });
  }
);

module.exports = router;
