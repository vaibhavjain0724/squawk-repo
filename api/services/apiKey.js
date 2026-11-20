const crypto = require("node:crypto");

function generateApiKey() {
  const secret = crypto.randomBytes(32).toString("hex");

  return `sq_${secret}`;
}

function generateBrowserKey() {
  const secret = crypto.randomBytes(32).toString("hex");

  return `sq_pub_${secret}`;
}

function hashApiKey(apiKey) {
  return crypto
    .createHash("sha256")
    .update(apiKey)
    .digest("hex");
}

module.exports = {
  generateApiKey,
  generateBrowserKey,
  hashApiKey
};