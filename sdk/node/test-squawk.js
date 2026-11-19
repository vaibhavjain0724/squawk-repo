
const {
  init,
  captureException
} = require("./src");

const apiKey = process.env.SQUAWK_API_KEY;

if (!apiKey) {
  throw new Error("Set SQUAWK_API_KEY before running this test");
}

init({
  apiKey,
  endpoint: process.env.SQUAWK_ENDPOINT ||
    "http://localhost:5000/api/v1/ingest",
  environment: "integration-test",
  release: "test-0.1.0"
});

async function main() {
  // Use the same error twice to test issue grouping.
  const error = new Error("Squawk end-to-end integration test");

  console.log("Sending first occurrence...");
  const first = await captureException(error);
  console.log("First result:", first);

  if (first.status !== "sent") {
    throw new Error("First event ingestion failed");
  }

  console.log("\nSending second occurrence...");
  const second = await captureException(error);
  console.log("Second result:", second);

  if (second.status !== "sent") {
    throw new Error("Second event ingestion failed");
  }

  console.log("\nBoth events accepted by Squawk!");
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
