const express = require("express");
const cors = require("cors");
const helmet = require("helmet");

const authRoutes = require("./auth");
const projectRoutes = require("./routes/projects");
const ingestRoutes = require("./routes/ingest");
const issueRoutes = require("./routes/issues");
const analyticsRoutes = require("./routes/analytics");
const adminRoutes = require("./routes/admin");

const app = express();

// 1. Global middleware
app.use(helmet());
app.use(cors());
app.use(express.json({ limit: "50kb" }));

// 2. Health check
app.get("/health", (req, res) => {
  res.status(200).json({
    status: "OK",
    message: "Squawk API is running",
  });
});

// 3. API routes
app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/projects", projectRoutes);
app.use("/api/v1", ingestRoutes);
app.use("/api/v1/projects", issueRoutes);
app.use("/api/v1/projects", analyticsRoutes);
app.use("/api/v1/admin", adminRoutes);

// 4. 404 handler
app.use((req, res) => {
  res.status(404).json({ error: "Route not found" });
});

// 5. Central error handler
app.use((err, req, res, next) => {
  if (res.headersSent) {
    return next(err);
  }

  if (err.type === "entity.too.large") {
    return res.status(413).json({ error: "Request body too large" });
  }

  if (err instanceof SyntaxError && err.status === 400 && "body" in err) {
    return res.status(400).json({ error: "Invalid JSON" });
  }

  console.error(err);
  res.status(500).json({ error: "Internal server error" });
});

module.exports = app;