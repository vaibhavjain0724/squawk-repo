import { Link } from "react-router-dom";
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

const browserInstall = "npm install /path/to/squawk/sdk/browser";
const browserSetup = `import Squawk from "squawk-browser-sdk";

Squawk.init({
  apiKey: "sq_pub_your_browser_key",
  endpoint: "http://localhost:2005/api/v1/ingest",
  environment: import.meta.env.MODE,
  release: "web@1.0.0",
});`;
const browserCapture = `// Uncaught errors and unhandled promise rejections are captured automatically.
// Use captureException or captureMessage for handled errors and custom signals:
try {
  submitCheckout(cart);
} catch (error) {
  await Squawk.captureException(error, {
    user: { id: currentUser.id },
    step: "payment",
  });
}

await Squawk.captureMessage("Checkout retried", { attempt: 2 });`;
const browserReactBoundary = `class SquawkErrorBoundary extends React.Component {
  componentDidCatch(error, info) {
    Squawk.captureException(error, {
      componentStack: info.componentStack,
    });
  }
  render() {
    return this.props.children;
  }
}`;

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
            <p>Capture client-side errors and unhandled promise rejections using a public browser key.</p>
          </div>
        </div>
        <div className="docs-callout">
          <strong>Try it live without leaving Squawk.</strong>
          <p>Open <Link to="/demo">Demo Playground</Link> in the sidebar, paste your <code>sq_pub_</code> browser key, and trigger real uncaught errors, rejected promises, and handled exceptions against your project.</p>
        </div>
        <div className="docs-steps">
          <section>
            <h3>Create a public browser key</h3>
            <p>Open <Link to="/projects">Projects</Link>, select your project, and generate a browser ingestion key. Copy it when it is revealed; the API stores only its hash and cannot show the original value later.</p>
          </section>
          <section>
            <h3>Understand the credential</h3>
            <p>A browser key begins with <code>sq_pub_</code> and is expected to be visible in a client-side bundle. It is not a secret server key. Origin restrictions, when added, are abuse control—not authentication.</p>
          </section>
          <section>
            <h3>Install the local package</h3>
            <p>Install <code>squawk-browser-sdk</code> from its path in this repository.</p>
            <CodeBlock label="Terminal" code={browserInstall} />
          </section>
          <section>
            <h3>Initialize once in your app entry</h3>
            <p>Calling <code>Squawk.init()</code> registers global <code>window</code> listeners for uncaught <code>error</code> and <code>unhandledrejection</code> events automatically (and exposes <code>window.Squawk</code>).</p>
            <CodeBlock label="JavaScript" code={browserSetup} />
          </section>
          <section>
            <h3>Manual capture &amp; React Error Boundary</h3>
            <p>Use <code>captureException</code>, <code>captureMessage</code>, <code>setUser</code>, and <code>setContext</code> for handled errors, or wrap React subtrees in an Error Boundary.</p>
            <CodeBlock label="JavaScript" code={browserCapture} />
            <CodeBlock label="React Error Boundary" code={browserReactBoundary} />
          </section>
          <section>
            <h3>Standalone integration demo</h3>
            <p>You can also run <code>examples/browser-demo</code> as a separate Vite/React test app to verify cross-origin ingestion against your Squawk API.</p>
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
          <li>Open <Link to="/issues">Issues</Link> and confirm the new event is grouped under the expected error.</li>
          <li>Open the issue to inspect its event samples and stack trace.</li>
        </ol>
      </article>
    </section>
  );
}
