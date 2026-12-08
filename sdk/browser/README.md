# squawk-browser-sdk

Zero-dependency browser error monitoring SDK for Squawk.

## Installation

```bash
npm install /path/to/squawk/sdk/browser
```

## Quick Start

```js
import Squawk from "squawk-browser-sdk";

Squawk.init({
  apiKey: "sq_pub_your_browser_key",
  endpoint: "http://localhost:2005/api/v1/ingest",
  environment: "production",
  release: "web@1.0.0"
});
```

Calling `init()` automatically registers `window` listeners for:
- `error` (uncaught runtime exceptions)
- `unhandledrejection` (unhandled Promise rejections)

## API

- `init(options)` — Initialize the SDK and attach global listeners.
  - `apiKey` (required): Public browser key (`sq_pub_...`)
  - `endpoint` (default `http://localhost:2005/api/v1/ingest`)
  - `environment` (default `"production"`)
  - `release` (default `null`)
  - `timeoutMs` (default `5000`)
  - `maxRetries` (default `2`)
  - `retryDelayMs` (default `250`)
  - `captureUnhandledErrors` (default `true`)
  - `captureUnhandledRejections` (default `true`)
  - `onEvent` (optional `(outcome, event) => void` callback)
- `captureException(error, context)` — Normalize and send an `Error` or thrown value.
- `captureMessage(message, context)` — Send a diagnostic message event.
- `setUser(user)` — Attach or clear (`null`) user metadata.
- `setContext(context)` — Merge persistent context onto subsequent events.
- `teardown()` — Remove global listeners and reset the client.
