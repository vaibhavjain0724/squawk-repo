
const crypto = require("node:crypto");

function normalizeMessage(message) {
  return message
    .replace(
      /\b[0-9a-f]{8}-[0-9a-f-]{27,}\b/gi,
      "<id>"
    )
    .replace(/\b\d+\b/g, "<number>")
    .replace(/\b[0-9a-f]{16,}\b/gi, "<id>")
    .trim()
    .toLowerCase();
}

function normalizeStack(stack) {
  if (!stack) return [];

  return stack
    .split("\n")
    .slice(1, 5)
    .map(line =>
      line
        .trim()
        .replace(/:\d+:\d+/g, "")
    );
}

function createFingerprint(event) {
  const normalized = {
    type: event.type.toLowerCase(),
    message: normalizeMessage(event.message),
    stack: normalizeStack(event.stack)
  };

  return crypto
    .createHash("sha256")
    .update(JSON.stringify(normalized))
    .digest("hex");
}

module.exports = {
  createFingerprint,
  normalizeMessage
};
