const crypto = require("node:crypto");

function safeEqual(a, b) {
  const bufA = Buffer.from(String(a));
  const bufB = Buffer.from(String(b));
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function requireDeveloperAccess(req, res, next) {
  if (!req.user || req.user.role !== "admin") {
    return res.status(403).json({
      error: "Restricted: admin privileges required",
      code: "ADMIN_REQUIRED"
    });
  }

  const requiredCode = process.env.DEVELOPER_ACCESS_CODE;
  if (requiredCode && requiredCode.trim()) {
    const providedCode = req.get("X-Developer-Key") || "";
    if (!providedCode || !safeEqual(providedCode, requiredCode.trim())) {
      return res.status(403).json({
        error: "Valid developer access code required",
        code: "DEVELOPER_KEY_REQUIRED"
      });
    }
  }

  return next();
}

module.exports = { requireDeveloperAccess };
