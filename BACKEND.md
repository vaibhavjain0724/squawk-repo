Squawk — Backend Plan
Goal: Build a backend that receives errors from our SDKs, groups them into issues, stores events, and provides data to the dashboard.
1. Architecture
We are going with a modular monolith, not microservices.
- One Express backend, divided into modules.
- MongoDB for permanent data.
- Redis for rate limiting and caching.
- Background workers/queue for tasks that don't need to happen during a request.
- Load balancer when we run multiple API instances.
We will start with one Express instance and keep the code ready to run multiple instances later.
2. Backend modules
Keep the backend organised into:
- Auth
- Projects
- Ingestion
- Issues
- Events
- Dashboard
- Search
Keep routes/controllers, services, models and middleware separate.
3. Error tracking flow
1. SDK catches an error and sends it to our API.
2. API checks the project key and validates the payload.
3. Apply rate limits and remove sensitive information.
4. Generate a fingerprint to identify similar errors.
5. Create or update the matching Issue in MongoDB.
6. Store the Event and update issue counts.
7. Dashboard fetches and displays the issues and events.
Start with saving events directly to MongoDB. Add a queue and workers when we need background processing.
4. What we need
- MongoDB: users, projects, issues and events.
- Redis: shared rate-limit counters and caching.
- Rate limiting: protect login, dashboard APIs and event ingestion. Use a shared Redis-backed limiter so it works across instances.
- Caching: cache dashboard data only when needed; use MongoDB indexes and pagination first.
- Load balancing: use Nginx locally to learn and test multiple Express instances. A hosting provider can handle this when we deploy multiple instances.
- Workers/queue: use BullMQ with Redis for background jobs when we add them.
- Security: hash passwords and secret server keys, validate inputs, restrict project access, and avoid storing sensitive data in error payloads.
- Testing: test APIs, duplicate events, rate limits and concurrent requests.
5. Scaling
One Express application can run as multiple processes using different ports. They all use the same MongoDB and Redis. The load balancer distributes requests between them.

We do not need multiple instances at the start. Our initial deployment can use one API instance; we can scale later if needed.
6. Zero-cost requirement
Do not use paid APIs, paid software or services that require a subscription. Prefer free and open-source tools that we can run locally or self-host.

Free hosting plans have limits, and public hosting may eventually cost money. Do not add a paid service without discussing it first.
7. Build order
1. Check and clean up the existing backend.
2. Finish auth and project management.
3. Build event ingestion and error grouping.
4. Build issue and event APIs for the dashboard.
5. Add rate limiting and Redis.
6. Add SDKs and connect the frontend.
7. Add queue/workers and semantic search later.
8. Test multiple API instances behind a load balancer.
Rule: Build what we need first. Don't add microservices, Kafka, Kubernetes or extra infrastructure just for the sake of it.