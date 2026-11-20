import { useState } from "react";

const nodeInstall = "npm install /path/to/squawk/sdk/node";
const nodeSetup = `const Squawk = require("squawk-node-sdk");

Squawk.init({
  apiKey: process.env.SQUAWK_API_KEY,
  environment: process.env.NODE_ENV || "development",
  release: process.env.APP_RELEASE || null,
});`;
const nodeCapture = `try {
  await chargeCustomer(customer);
} catch (error) {
  await Squawk.captureException(error, {
    user: { id: customer.id },
    route: "/api/charges",
  });
  throw error;
}

await Squawk.captureMessage("Checkout started", {
  cartId: cart.id,
});`;
const expressSetup = `const express = require("express");
const Squawk = require("squawk-node-sdk");

const app = express();
// Register after application routes and before your final error response.
app.use(Squawk.expressErrorHandler);`;

function CodeBlock({ label, code }) {
  const [copyState, setCopyState] = useState("Copy");

  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopyState("Copied");
      window.setTimeout(() => setCopyState("Copy"), 1600);
    } catch {
      setCopyState("Copy failed");
    }
  }

  return (
    <div className="docs-code">
      <div className="docs-code__bar">
        <span>{label}</span>
        <button type="button" onClick={copy}>{copyState}</button>
      </div>
      <pre><code>{code}</code></pre>
    </div>
  );
}

export default function Tutorials() {
  return (
    <section className="page-stack docs-page">
      <header className="page-heading docs-heading">
        <div>
          <p className="eyebrow">Developer docs</p>
          <h1>Send your first event</h1>
          <p>Squawk SDKs turn errors and useful application signals into grouped issues your team can investigate.</p>
        </div>
      </header>

      <nav className="docs-jump-links" aria-label="Tutorial sections">
        <a href="#node">Node.js SDK</a>
        <a href="#browser">Browser SDK</a>
        <a href="#verify">Verify delivery</a>
      </nav>

      <article className="docs-tutorial" id="node">
        <div className="docs-tutorial__heading">
          <span className="docs-index">01</span>
          <div>
            <h2>Node.js SDK</h2>
            <p>Use the server SDK for backend applications, workers, and APIs.</p>
          </div>
        </div>
        <div className="docs-steps">
          <section>
            <h3>Install the local package</h3>
            <p>The current Node SDK is a local package in this repository. Install it from its path while developing Squawk.</p>
            <CodeBlock label="Terminal" code={nodeInstall} />
          </section>
          <section>
            <h3>Initialize once at startup</h3>
            <p>Set <code>SQUAWK_API_KEY</code> in your server environment. This <strong>secret server ingestion key</strong> must never be bundled into browser code or committed to a repository.</p>
            <CodeBlock label="JavaScript" code={nodeSetup} />
          </section>
          <section>
            <h3>Capture errors and messages</h3>
            <p><code>captureException</code> accepts an <code>Error</code>. <code>captureMessage</code> records a non-empty string. Both return delivery details including an event ID and status.</p>
            <CodeBlock label="JavaScript" code={nodeCapture} />
          </section>
          <section>
            <h3>Express error middleware</h3>
            <p>The SDK exposes <code>expressErrorHandler</code>. It reports an Express error and then forwards it to your existing error handling flow.</p>
            <CodeBlock label="JavaScript" code={expressSetup} />
          </section>
        </div>
      </article>

      <article className="docs-tutorial" id="browser">
        <div className="docs-tutorial__heading">
          <span className="docs-index">02</span>
          <div>
            <h2>Browser SDK</h2>
            <p>Prepare a browser project without confusing a public browser key with a server secret.</p>
          </div>
        </div>
        <div className="docs-callout docs-callout--warning">
          <strong>The browser SDK has not been implemented yet.</strong>
          <p>There is no <code>sdk/browser</code> package, so Squawk does not currently provide a production browser install command, import, automatic error capture, promise-rejection handler, or React Error Boundary. This page intentionally does not invent those APIs.</p>
        </div>
        <div className="docs-steps">
          <section>
            <h3>Create a public browser key</h3>
            <p>Open <a href="/projects">Projects</a>, select your project, and generate a browser ingestion key. Copy it when it is revealed; the API stores only its hash and cannot show the original value later.</p>
          </section>
          <section>
            <h3>Understand the credential</h3>
            <p>A browser key begins with <code>sq_pub_</code> and is expected to be visible in a client-side bundle. It is not a secret server key. Origin restrictions, when added, are abuse control—not authentication.</p>
          </section>
          <section>
            <h3>Use the integration demo</h3>
            <p><code>examples/browser-demo</code> is a separate React test application. It defines the future integration contract and reports that the SDK is unavailable until a real bundle exposes <code>window.Squawk</code>. It is not a substitute for the SDK.</p>
          </section>
        </div>
      </article>

      <article className="docs-tutorial" id="verify">
        <div className="docs-tutorial__heading">
          <span className="docs-index">03</span>
          <div>
            <h2>Verify delivery</h2>
            <p>Confirm an event in the product, not only in application logs.</p>
          </div>
        </div>
        <ol className="docs-checklist">
          <li>Send a test exception or message from your application.</li>
          <li>Select the same project in Squawk’s sidebar.</li>
          <li>Open <a href="/issues">Issues</a> and confirm the new event is grouped under the expected error.</li>
          <li>Open the issue to inspect its event samples and stack trace.</li>
        </ol>
      </article>
    </section>
  );
}
