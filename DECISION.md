# Squawk: Design

Squawk is an error tracking platform. Developers add `squawk-sdk` to their app, errors are reported to Squawk, grouped into issues, and shown on a dashboard with search.

## 1. Functional requirements

1. A user can sign up, log in, and manage their own projects.
2. Creating a project gives an API key, shown once.
3. The SDK reports errors from browser and Node/Express apps using that key.
4. The system groups identical errors into issues with a count, first seen, and last seen.
5. The dashboard shows an issue list, issue details, an error timeline, and lets the user mark issues open, resolved, or ignored.
6. Users can search their errors by keyword and by meaning (semantic search).
7. An admin can see platform-level metadata, and access to error contents is audit-logged.
8. A read-only demo mode with seeded data.

## 2. Non-functional requirements

- **Performance:** the ingestion endpoint replies quickly, because slow work like embeddings happens after the response. Target: under 200 ms.
- **Reliability:** if Squawk is down or slow, the customer's app must not be affected. The SDK is fire-and-forget.
- **Scalability:** survive error bursts through SDK dedupe, per-key rate limits, grouping, and sampling.
- **Security and privacy:** hashed passwords and API keys, scrubbing of sensitive data, role-based access, audit logs.
- **Data retention:** old events delete automatically (TTL).
- **Consistency:** counts can be slightly delayed (eventual consistency is fine), but an issue must never be duplicated.
- **Usability:** the customer's setup is one line of code.
- **Cost:** runs on free tiers with no paid API keys.

## 3. Assumptions and estimation

- Demo scale: 100 projects, averaging 10 events per second.
- That is about 864,000 events a day.
- At roughly 2 KB per event, that is about 1.7 GB a day.
- Free database tiers are small, so sampling and TTL are required, not optional.

## 4. Out of scope

Source maps, performance monitoring, multi-region scale, LLM-generated answers, team collaboration features.

---

## 5. High-level design (HLD)


### Components

- **SDK:** catches errors in the customer's app and sends them.
- **Ingestion API:** validates, protects, groups, and stores errors. Public-facing, API-key auth.
- **Dashboard API:** serves the React app. JWT auth, user and admin routes.
- **MongoDB:** the single data store.
- **React app:** user dashboard and admin panel.
- **Embedding step:** computes a vector for each new issue after the response is sent.

### Main flows

1. **Report:** SDK, then ingestion API (key check, rate limit, scrub, fingerprint), then upsert the issue and store a sample event, then `202`.
2. **View:** React app, then dashboard API, then issues and pre-aggregated stats.
3. **Search:** query, then embed, then compare against the project's issues, then ranked results.

### Key HLD decisions

- One backend service (a monolith is simpler to build and explain).
- Issues and events are separate collections.
- Pre-aggregated counts for fast dashboards.
- Slow work happens after the response.

### Where it would scale later

- Put a queue between ingestion and the database.
- Split ingestion into its own service.
- Move similarity search to a vector index.
 

 ### low level design


1. Structure

squawk/
  api/
    server.js      Express setup, DB connect, middleware, error handler, starts server
    models.js      all Mongoose schemas
    auth.js        signup, login, requireAuth, requireRole
    ingest.js      /api/ingest route + apiKeyAuth + rateLimit + scrub + fingerprint
    dashboard.js   projects, issues, stats, search, admin routes
    .env
  web/             React app (Vite)
  sdk/index.js     whole SDK in one file
  DECISIONS.md

2. Data model (all in models.js)

User:     email (unique, lowercase), passwordHash, role ('user'|'admin'), createdAt
Project:  owner (ref User), name, apiKeyHash (unique), apiKeyPrefix,
          allowedOrigins [String], ratePerMinute, createdAt
Issue:    project (ref), fingerprint, title, type, status ('open'|'resolved'|'ignored'),
          firstSeen, lastSeen, count, embedding [Number], embeddingStatus
Event:    project, issue, message, stack, url, userAgent, timestamp
Stat:     project, issue, bucket (start of hour), count
AuditLog: admin, action, targetProject, timestamp

3. Indexes

Project: unique apiKeyHash
Issue: unique {project, fingerprint}, {project, lastSeen: -1}, text index on title
Event: {issue, timestamp: -1}, TTL on timestamp (retention period of your choice)
Stat: unique {issue, bucket}, plus {project, bucket}

4. Auth (auth.js)

POST /api/auth/signup: validate email and password, bcrypt hash, save, return 201 without the hash. Duplicate email returns 409.
POST /api/auth/login: find user, bcrypt.compare, sign a JWT with {id, role} and a short expiry (for example 1 hour). Wrong email and wrong password return the same 401 message.
requireAuth: read Authorization: Bearer <token>, verify, set req.user, otherwise 401.
requireRole('admin'): checks req.user.role, otherwise 403.

5. Projects and API keys (in dashboard.js)

Create: generate a key with crypto.randomBytes(24).toString('hex') plus a prefix like sq_. Store only the SHA-256 hash and the first few characters. Return the full key once.
Rotate: generate a new key, replace the hash.
All project routes check project.owner === req.user.id.

6. Ingest contract (ingest.js)

json
{ "type": "TypeError", "message": "...", "stack": "...", "url": "...",
  "userAgent": "...", "timestamp": "..." }

Responses: 202 ok, 401 bad key, 413 too large, 429 rate limited.

7. Ingest handler, in order

apiKeyAuth: read x-squawk-key, SHA-256 it, find the project. Optionally check Origin against allowedOrigins.
Rate limit per project key (see 9).
Validate shape; reject oversized bodies with express.json({ limit: '50kb' }).
scrub(payload).
fingerprint(payload).
Upsert the issue by {project, fingerprint}: $setOnInsert for title, type, status, firstSeen; $inc: {count: 1}; $set: {lastSeen}. Use upsert and new: true, and check whether it was newly created (in Mongoose, the includeResultMetadata option exposes updatedExisting; check the docs for your version).
Upsert the hourly Stat with $inc: {count: 1} and new: true.
Sampling trick: if the returned Stat.count is at or below your limit (say 10), save the Event. Otherwise skip it. No extra queries needed.
If the issue was new, start the embedding in the background, without awaiting it.
Respond 202.

8. Fingerprint and scrub

normalise(message): replace numbers, UUIDs, hex ids, quoted strings, URL query strings
topFrames(stack):   first 3 frames, keep file path + function name, drop line:column
fingerprint = sha256(type + normalise(message) + topFrames(stack))

scrub(obj): walk the object, redact keys like password, token, authorization, secret, cookie,
            and mask anything that looks like an email address

9. Rate limiting
Use express-rate-limit with a keyGenerator that returns the project’s key hash, or a small in-memory counter map keyed by project and minute. Limitation to note in DECISIONS.md: in-memory counters reset on restart and don’t work across multiple servers. A shared store like Redis would fix that.

10. SDK (sdk/index.js)

init({ apiKey, endpoint }): in a browser, registers window.onerror and unhandledrejection. In Node, exports an Express error middleware plus process.on('uncaughtException' / 'unhandledRejection').
capture(err): build the payload, check a local dedupe map (same message and top frame within N seconds means skip), check a per-page cap, then send.
send: fetch with keepalive: true and a short timeout, errors swallowed. The SDK must never throw.

11. Dashboard routes (dashboard.js)

GET    /api/projects                 own projects
POST   /api/projects                 create, returns key once
POST   /api/projects/:id/rotate-key
DELETE /api/projects/:id
GET    /api/projects/:id/issues      filters (status), pagination, sorted by lastSeen
GET    /api/issues/:id               plus its sample events
PATCH  /api/issues/:id               change status
GET    /api/projects/:id/stats       hourly or daily counts for the graph
GET    /api/search?q=&mode=          keyword | semantic

12. Search

Keyword: Issue.find({ project: {$in: myProjects}, $text: {$search: q} }).
Semantic: embed q with the local model, load that user’s issues with embedding set, compute cosine similarity in Node, return the top 10. Filter by project first.
Embedding step: after a new issue is saved, embed title + top stack frames, store the vector, and set embeddingStatus to done or failed. Load the model once and reuse it.

13. Admin and demo

Admin routes sit behind requireAuth and requireRole('admin').
GET /api/admin/overview returns counts only: projects, events per day, rate-limit hits, storage estimate.
Any view of actual error content writes an AuditLog entry first.
Demo: a seed.js script creates a demo user, projects, and issues, and the demo login gets a read-only role.

14. Errors
One error-handling middleware at the bottom of server.js returns JSON { error: "..." } with the right status code. A duplicate-key error on the issue upsert (two requests racing) is retried once.

Once the repo is sorted, chunk 1 is server.js with Express, helmet, cors, the MongoDB connection, and /health. Tell me when the pull and push worked.