# Squawk browser SDK demo

This is a standalone React/Vite customer-style application for exercising the future Squawk browser SDK.

## Run

```bash
npm install
npm run dev
```

The demo expects a browser SDK bundle to expose this contract on `window.Squawk`:

```js
window.Squawk = {
  init(options) {},
  captureException(error, context) {},
  captureMessage(message, context) {},
  setUser(user) {},
  setContext(context) {},
};
```

It deliberately does not implement or mock the browser SDK in production code. Until a real bundle is loaded, the UI reports that the SDK is unavailable.

The demo defaults to `http://localhost:2005/api/v1/ingest`. Enter the project ingestion key at runtime; it is kept only in React memory and is not committed, logged, or persisted.

`npm test` verifies the integration bridge contract using a test-only SDK double.
