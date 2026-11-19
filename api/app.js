
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const authRoutes = require("./auth");

const app = express();

app.use(helmet());
app.use(cors()); // We'll restrict origins when we configure deployment.
app.use(express.json({ limit: "50kb" }));

app.get("/health", (req, res) => {
  res.status(200).json({
    status: "OK",
    message: "Squawk API is running",
  });
});

app.use("/api/v1/auth", authRoutes);

// Unknown routes return JSON, not Express's default HTML.
app.use((req, res) => {
  res.status(404).json({ error: "Route not found" });
});

// Central error handler.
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
