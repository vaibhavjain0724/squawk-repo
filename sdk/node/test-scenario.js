
const { init, captureException } = require("./src");

const apiKey = process.env.SQUAWK_API_KEY;

if (!apiKey) {
  throw new Error("Missing SQUAWK_API_KEY environment variable");
}

init({
  apiKey,
  endpoint:
    process.env.SQUAWK_ENDPOINT ||
    "http://localhost:2005/api/v1/ingest",
  environment: "integration-test",
  release: "test-0.2.0",
});

async function sendAndVerify(label, error) {
  console.log(`\nSending: ${label}`);

  const result = await captureException(error);

  console.log(result);

  if (result.status !== "sent") {
    throw new Error(`${label} failed: ${result.reason}`);
  }

  return result;
}

async function main() {
  // TEST 1: Same error twice — should create one Issue.
  const repeatedError = new Error(
    "Squawk grouping verification test"
  );

  await sendAndVerify("Repeated error - occurrence 1", repeatedError);
  await sendAndVerify("Repeated error - occurrence 2", repeatedError);

  // TEST 2: Different error — should create another Issue.
  const differentError = new Error(
    "Squawk different error verification test"
  );

  await sendAndVerify("Different error", differentError);

  // TEST 3: Another different error.
  const thirdError = new TypeError(
    "Squawk TypeError verification test"
  );

  await sendAndVerify("Third error", thirdError);

  console.log("\nAll test events were accepted by Squawk.");
  console.log("Now verify grouping in the dashboard.");
}

main().catch((error) => {
  console.error("\nTEST FAILED:", error.message);
  process.exitCode = 1;
});
