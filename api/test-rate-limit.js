
const { randomUUID } = require("node:crypto");
const { init, captureMessage } = require("../sdk/node");

const API_KEY = process.env.SQUAWK_API_KEY;
const ENDPOINT =
  process.env.SQUAWK_ENDPOINT ||
  "http://localhost:2005/api/v1/ingest";

const LIMIT = Number(process.env.RATE_LIMIT_TEST_MAX || 3);
const TOTAL_REQUESTS = LIMIT + 2;

if (!API_KEY) {
  console.error("Missing SQUAWK_API_KEY environment variable.");
  process.exit(1);
}

if (!Number.isInteger(LIMIT) || LIMIT < 1) {
  console.error("RATE_LIMIT_TEST_MAX must be a positive integer.");
  process.exit(1);
}

// Initialize the actual Squawk SDK.
// Disable retries so 429 responses aren't retried automatically.
init({
  apiKey: API_KEY,
  endpoint: ENDPOINT,
  environment: "development",
  release: "rate-limit-test",
  maxRetries: 0
});

async function runTest() {
  console.log("\nSquawk Redis Rate Limit Test");
  console.log(`Endpoint: ${ENDPOINT}`);
  console.log(`Expected limit: ${LIMIT}`);
  console.log("--------------------------------");

  let passed = true;

  for (let i = 1; i <= TOTAL_REQUESTS; i++) {
    try {
      const result = await captureMessage(
        `Squawk rate limit test ${randomUUID()}`
      );

      const expectedSuccess = i <= LIMIT;

      // The SDK reports successful delivery as "sent".
      // A rejected request should report HTTP 429.
      const requestPassed = expectedSuccess
        ? result?.status === "sent" && result?.httpStatus === 202
        : result?.status === "failed" &&
          /429/.test(result?.reason || "");

      if (!requestPassed) passed = false;

      console.log(
        `Request ${i}:`,
        result || "SDK did not return a delivery result",
        requestPassed ? "PASS" : "FAIL"
      );
    } catch (error) {
      passed = false;
      console.error(`Request ${i} failed:`, error.message);
    }
  }

  console.log("--------------------------------");
  console.log(
    passed ? "RATE LIMIT TEST PASSED" : "RATE LIMIT TEST FAILED"
  );
}

runTest();
