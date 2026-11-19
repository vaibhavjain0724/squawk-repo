
// require("dotenv").config();

// const express = require("express");
// const mongoose = require("mongoose");
// const cors = require("cors");
// const helmet = require("helmet");
// const authRoutes = require( "./auth" );
// // Create our Express application
// const app = express();

// // Global middleware
// app.use(helmet());
// app.use(cors());
// app.use(express.json({ limit: "50kb" }));

// // Health check route
// app.get("/health", (req, res) => {
//   res.status(200).json({
//     status: "OK",
//     message: "Squawk API is running",
//     database:
//       mongoose.connection.readyState === 1
//         ? "connected"
//         : "disconnected",
//   });
// });

// app.use("/api/auth", authRoutes);

// // Start the application
// const startServer = async () => {
//   try {
//     await mongoose.connect(process.env.MONGODB_URI);

//     console.log("MongoDB connected successfully");

//     const PORT = process.env.PORT || 5000;

//     app.listen(PORT, () => {
//       console.log(`Squawk API running on port ${PORT}`);
//     });
//   } catch (error) {
//     console.error("Failed to start server:", error.message);
//     process.exit(1);
//   }
// };

// startServer();


require("dotenv").config();

const mongoose = require("mongoose");
const app = require("./app");
const { closeRedis, connectRedis } = require("./redis");

const startServer = async () => {
  if (!process.env.MONGODB_URI) {
    throw new Error("MONGODB_URI is not configured");
  }

  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
    throw new Error("JWT_SECRET must be at least 32 characters");
  }

  if (!process.env.REDIS_URL) {
    throw new Error("REDIS_URL is not configured");
  }

  await mongoose.connect(process.env.MONGODB_URI);
  console.log("MongoDB connected successfully");

  await connectRedis();
  console.log("Redis connected successfully");

  const PORT = process.env.PORT || 5000;

  const server = app.listen(PORT, () => {
    console.log(`Squawk API running on port ${PORT}`);
  });

  const shutdown = async (signal) => {
    console.log(`${signal} received. Shutting down...`);

    server.close(async () => {
      await closeRedis();
      await mongoose.connection.close();
      process.exit(0);
    });
  };

  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));
};

if (require.main === module) {
  startServer().catch((error) => {
    console.error("Failed to start server:", error.message);
    process.exit(1);
  });
}

module.exports = { startServer };
