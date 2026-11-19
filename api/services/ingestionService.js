
const { Issue, Event } = require("../models");
const { createFingerprint } = require("./fingerprint");

async function findOrCreateIssue(projectId, event, receivedAt) {
  const fingerprint = createFingerprint(event);

  const update = {
    $setOnInsert: {
      projectId,
      fingerprint,
      fingerprintVersion: 1,
      title: `${event.type}: ${event.message}`.slice(0, 200),
      type: event.type,
      status: "open",
      firstSeen: receivedAt,
      count: 0
    },
    $max: {
      lastSeen: receivedAt
    }
  };

  try {
    return await Issue.findOneAndUpdate(
      { projectId, fingerprint },
      update,
      {
        upsert: true,
        new: true,
        setDefaultsOnInsert: true
      }
    );
  } catch (error) {
    // Concurrent upserts can race against the unique index.
    if (error.code !== 11000) {
      throw error;
    }

    return Issue.findOneAndUpdate(
      { projectId, fingerprint },
      { $max: { lastSeen: receivedAt } },
      { new: true }
    );
  }
}

async function ingestEvent(projectId, event) {
  const receivedAt = new Date();

  const issue = await findOrCreateIssue(
    projectId,
    event,
    receivedAt
  );

  try {
    await Event.create({
      eventId: event.eventId,
      projectId,
      issueId: issue._id,
      type: event.type,
      message: event.message,
      stack: event.stack,
      url: event.url,
      environment: event.environment,
      release: event.release,
      timestamp: new Date(event.timestamp),
      receivedAt,
      user: event.user,
      context: event.context
    });
  } catch (error) {
    if (error.code === 11000) {
      return {
        duplicate: true,
        issueId: issue._id
      };
    }

    throw error;
  }

  await Issue.updateOne(
    { _id: issue._id },
    {
      $inc: { count: 1 },
      $max: { lastSeen: receivedAt }
    }
  );

  return {
    duplicate: false,
    issueId: issue._id
  };
}

module.exports = { ingestEvent };
