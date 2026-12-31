# finanzBuddy Architecture

## Scope and sources of truth

This document describes the current repository architecture and the boundaries between the UI, API Gateway, parser service, and shared infrastructure. It is a contributor map, not a substitute for executable configuration or behavioral specifications: when details conflict, the source code and deployment configuration are authoritative and this document should be corrected in the same change.

- [Documentation map](README.md) — subsystem entry points, implementation paths, current capabilities, and archived changes.

- [Root README](../README.md) — product overview, quick start, and deployment commands.
- [API Gateway README](../api-gateway/README.md) — gateway configuration, endpoint examples, and operational constraints.
- [Parser Service README](../parser-service/README.md) — parser configuration, format support, retries, and metrics.
- [UI README](../ui/README.md) — frontend development and build commands.
- [UI design system](../ui/DESIGN_SYSTEM.md) — visual and interaction standards.
- [homeBuddy identity migration](HOMEBUDDY_IDENTITY_MIGRATION.md) — import order, cutover, verification, and rollback on the earlier standalone stack.
- `openspec/specs/` — durable capability and behavior requirements.

## System overview

finanzBuddy is a monorepo application for uploading financial documents, extracting transactions, and reviewing the resulting data. The browser signs in on authBuddy's own host, sends the code exchange, token renewal, and sign-out to `/api/auth/` on the UI, which forwards them to authBuddy, and sends other `/api/` requests to the API Gateway. authBuddy owns account credentials and token issuance; the gateway validates homeBuddy tokens and owns document APIs. The parser consumes upload events asynchronously and reports processing status back to the gateway.

```text
Browser
  │ HTTPS / same-origin /api
  ▼
UI (React SPA, served by Nginx) ── /api proxy ──► API Gateway (Spring Boot)
          └── /api/auth/{token,refresh,logout} ──► authBuddy (accounts, sessions, RS256 JWT, JWKS)
                                                       │          │
                                  document metadata ───┘          ├──► SeaweedFS S3 gateway
                                                       │          │    original documents
                                                       │          ▼
                                                       │      PostgreSQL
                                                       │      users, documents, outbox,
                                                       │      transaction versions/categories/tags
                                                       │
                                                       └── outbox relay ──► Kafka
                                                                              │
                                                                              ▼
                                                                    Parser Service
                                                                    │          │
                                          download original ◄───────┘          ├── parse and persist
                                          from SeaweedFS                        │   transactions
                                                                                ▼
                                                                            PostgreSQL
                                                                            transactions,
                                                                            processed_documents

Parser Service ── service-key authenticated status update ──► API Gateway
central homeBuddy Prometheus ◄── metrics over finanzbuddy-metrics ── API Gateway / Parser / Kafka exporter
```

The API Gateway and parser service use the same PostgreSQL database and S3 bucket, but manage different tables and lifecycle responsibilities. Kafka carries document-upload events; transaction data is read by the gateway from the parser-owned tables for UI queries.

## Components and responsibilities

| Component | Responsibility | Main implementation areas |
|---|---|---|
| UI | Sign-in session through authBuddy, dashboard, document upload/list/detail, transaction history and editing | `ui/src/auth/`, `ui/src/pages/`, `ui/src/components/`, `ui/src/api/` |
| API Gateway | JWKS token validation and local account projection, document upload and ownership, document status, dashboard/history APIs, transaction category/version, tag and rule operations, import-time rule application, outbox delivery | `api-gateway/src/main/java/com/finanzbuddy/api/` |
| Parser Service | Kafka consumption, object download, format-specific parsing, deduplication, transaction persistence, status reporting | `parser-service/src/main/java/com/finanzbuddy/parser/` |
| PostgreSQL | Shared relational store; each service applies its own Liquibase changelog | `api-gateway/src/main/resources/db/changelog/`, `parser-service/src/main/resources/db/changelog/` |
| SeaweedFS | S3-compatible storage for original documents; Compose keeps the service name `minio` and `MINIO_*` settings for client compatibility | `docker-compose.yml`, each service's storage configuration |
| Kafka | Asynchronous document-upload event transport | Compose broker; topics `documents.csv`, `documents.pdf`, `documents.xml` |
| Monitoring | Kafka exporter and the `finanzbuddy-metrics` network; Prometheus and Grafana run in the root homeBuddy stack | `docker-compose.yml`, root `monitoring/` |

## Data ownership and service boundaries

Both services connect to the same database/schema. IDs crossing service boundaries are numeric IDs carried in the event and rows; the parser's transaction rows are not JPA relationships to gateway-owned user/document entities.

| Data | Owner/writer | Readers and purpose |
|---|---|---|
| `users` | API Gateway | Local owner projection linked by unique nullable `account_id` to the authBuddy account UUID; existing numeric `id` keeps document and transaction ownership stable. Legacy password hashes remain temporarily for rollback; new users have no local hash. |
| `documents` | API Gateway | Upload metadata, ownership, status and document list/detail APIs |
| `outbox_events` | API Gateway | Durable event publication after an upload or reprocess request |
| `transactions`, `processed_documents` | Parser Service | Gateway reads transactions for document details, dashboard, history, and ownership-scoped category edits; the processed marker makes event handling idempotent and stores the saved/skipped duplicate counts |
| `transaction_versions`, `personal_transaction_categories` | API Gateway | Full snapshots for category edits/history and each user's reusable category list |
| `personal_transaction_tags`, `transaction_tag_assignments` | API Gateway | Owner-scoped reusable tag dictionary and current transaction assignments, independent of snapshots |
| `transaction_tag_rules`, `transaction_tag_rule_conditions`, `transaction_tag_rule_contributions` | API Gateway | Owner-scoped rules, ordered text conditions, and rule sources for effective tag assignments |

The gateway intentionally accesses parser-owned transactions through JDBC (`TransactionReadRepository` and `TransactionCategoryRepository`) rather than mapping the `transactions` table as a JPA entity. This keeps gateway Hibernate schema validation from requiring a table that the parser service creates and permits the gateway to start before the parser. The gateway migration for category/version tables likewise does not require a foreign-key constraint to a parser-owned table.

History and document transaction reads project the latest saved version when one exists, otherwise they return the parser's original transaction row. Category changes are recorded by the gateway as complete snapshots; the parser remains the writer of imported transaction rows.

Gateway migration 010 adds personal tags and assignments without a foreign key to parser-owned `transactions`, so the gateway can start before parser tables exist. Tag reads and writes verify ownership through the transaction and document join. The shared transaction editor saves category and tags in one database transaction, locking the gateway-owned document row; legacy category writes use the same lock. Category changes create snapshots, while tag-only edits leave version history unchanged. Tag metadata never appears in snapshot payloads. Deploy the additive schema and backend before the UI; rolling back migration 010 explicitly deletes tag data.

Gateway migration 011 adds owner-scoped rules, ordered conditions, and per-rule contributions. It also marks existing assignments as manual. An assignment remains visible while it has a manual source or any rule contribution. Both migrations avoid foreign keys to parser-owned `transactions`; rule and assignment rows use owner-consistent references to gateway-owned users, tags, rules, and documents. Rule mutations and editor saves lock the owner row before changing assignments. Deleting a rule without cleanup promotes its contributions to manual assignments; cleanup removes only that rule's source. Rule changes do not create category versions.

## Document processing flow

1. The user signs in through authBuddy and uploads a file through `POST /documents` with its homeBuddy token (the UI renews first unless the token lasts five more minutes, and repeats the upload once if it expired on the way). The default accepted upload type is `CSV`; PDF/XML are recognized by the gateway but rejected unless configured and supported by a running parser. The gateway's multipart limit is 10 MB per file.
2. The gateway creates a `PENDING` document row, stores the original under `users/{userId}/{documentId}-{originalFilename}` in the configured S3 bucket, then stores the object path and upload event in one database transaction. Failed finalization cleans up the orphaned object/row where possible.
3. The scheduled outbox relay publishes the persisted JSON event to `documents.{type}` with the document ID as the Kafka key, then marks it delivered. Failed sends are retried with backoff and eventually dead-lettered in the outbox. Delivery is at-least-once; the gateway relay assumes one gateway instance, while the parser deduplicates redelivered events by document ID and repeated bank transactions by content (see step 4).
4. The parser's configured listener downloads the object, routes it to the format-specific parser, and writes a `processed_documents` marker plus the extracted rows to `transactions` transactionally. Under a per-owner PostgreSQL advisory lock it saves only rows the owner does not already have, compared by booking date, value date, amount, currency, counterparty, and description and matched by quantity, and records the saved and skipped counts on the marker. The marker also remembers whether the gateway accepted `PROCESSED`; historic markers with stored rows are queued for a fresh report, and all unconfirmed documents of the owner are retried when another of that owner's documents is handled, so a lost status report cannot hide stored transactions. CSV is enabled by default; PDF and XML listeners are disabled and their parsers are stubs.
5. The parser reports `PROCESSING`, `PROCESSED`, or `FAILED` to `PUT /internal/documents/{id}/status` using `X-Internal-Api-Key`; `PROCESSED` carries the optional `savedTransactions` and `skippedDuplicates` counts. On the first `PROCESSING` to `PROCESSED` report, the gateway locks the owner and document, evaluates that owner's current rules against the committed imported rows, and commits contributions, effective assignments, and status together. If application fails, the status remains `PROCESSING` and the parser's status retry can repeat the call. Duplicate `PROCESSED` reports do not rerun rules. The gateway retains failure detail only for `FAILED` and can enqueue another upload event when a failed document is reset to `PENDING`.
6. The UI polls document/dashboard data while relevant screens are open and queries processed transactions through the gateway. User-facing reads are scoped to the authenticated owner.

Every upload forms one trace across these steps (see [Tracing](#tracing)).

## Tracing

Both application components record traces with Spring Boot's OpenTelemetry starter and send them with OTLP over HTTP to the central collector `homebuddy-alloy:4318` over `finanzbuddy-metrics` (root capability [`homebuddy-tracing`](https://github.com/RtCryo/homeBuddy/blob/main/openspec/specs/homebuddy-tracing/spec.md)). Resource attributes: `service.name` = `finanzbuddy-api-gateway` or `finanzbuddy-parser-service`, `service.namespace = finanzbuddy`.

```
upload request (api-gateway, server span)
  ├─ JWKS fetch to authBuddy (client span, first validation only)
  └─ outbox row with the request's W3C traceparent (column outbox_events.trace_parent)
outbox publish (api-gateway, child of the stored context; scheduled relay)
  └─ Kafka send documents.{type} (producer span, traceparent record header)
       └─ Kafka receive (parser-service, consumer span)
            └─ PUT /internal/documents/{id}/status (client span) ─► api-gateway server span
```

- **Outbox.** `DocumentService` stores the current `traceparent` with the event (`OutboxTraceContext`); `OutboxRelay` publishes each event in an `outbox publish` span whose parent is that context, or in a new trace when it is empty (events written before migration 015 or outside a trace). The event payload is unchanged.
- **Kafka.** The gateway's auto-configured `KafkaTemplate` is observed through `spring.kafka.template.observation-enabled`; the parser's own listener container factory and dead-letter template enable observation in `KafkaConfig`. Records carry the trace context in their headers, and the parser follows the gateway's sampling decision.
- **HTTP clients.** The gateway's JWKS `RestTemplate` (30 s connect and read timeout) and the parser's `RestClient.Builder` (`RestClientConfig`, used by `GatewayStatusClient`) carry the observation registry, so both calls are client spans that send `traceparent`.
- **Filtered spans.** `TracingConfiguration` in each component keeps `/actuator/**` out of the traces; the gateway also drops the spans of `@Scheduled` runs (outbox poll, reconciler, retention, metrics refresh) and Spring Security's spans inside actuator requests. Observations still run, so HTTP and task metrics are unchanged.
- **Configuration.** `application.yml` sets sampling to 1.0, the resource attributes, and switches off the starter's OTLP metrics and log export. The export endpoint is set only in `docker-compose.yml`, so tests and host runs export nothing. `API_GATEWAY_TRACING_SAMPLING_PROBABILITY` and `PARSER_SERVICE_TRACING_SAMPLING_PROBABILITY` in `.env` lower sampling.
- **Logs and privacy.** The default console pattern carries `[<traceId>-<spanId>]` inside a trace. Spans hold routes, topics, partitions, and the record key (document id); never tokens, the internal API key, file names or contents, transaction fields, or amounts. Exception messages can quote document content (a parser error names the CSV value it could not read), so `SanitizingSpanExporter` in each component wraps every span exporter: exported spans lose their status description, and exception events keep only `exception.type`. The full error stays in the log, which links to the trace.
- **Outages.** Spans that cannot be exported are dropped with a log message; uploads, parsing, and status updates are unaffected.

## HTTP interface

Rule create and update requests accept an existing owned tag ID or a new tag name. The Gateway resolves a new name and saves the rule within one transaction, so failures roll back both.
Category conditions may also request new personal category names. The Gateway validates that each name belongs to a Category condition and saves those dictionary entries with the rule in the same transaction. Rule authoring never assigns a transaction category or creates a category version.

The UI sends API requests to `/api`. Nginx forwards exactly `/api/auth/token`, `/api/auth/refresh`, and `/api/auth/logout` to authBuddy (`auth:8080` over the internal `finanzbuddy-identity` network), answers everything else under `/api/auth/` with 404, and forwards other `/api/` requests to the gateway. Nginx returns 404 for `/api/actuator` and `/api/internal`. Gateway `/auth/**` routes do not exist.

Signing in follows the root capability `homebuddy-single-sign-on`: the browser goes to `auth.<base>` for an authorization code (PKCE), comes back to `/auth/callback`, and exchanges it on the UI origin. authBuddy answers with a 15-minute access token, which the UI keeps in memory only, and sets the renewal cookie `__Secure-homebuddy-renewal` (`HttpOnly`, path `/api/auth/`), which never reaches the gateway. The proxy passes `Origin`, `Cookie`, `Set-Cookie`, and the client address on. See the [UI README](../ui/README.md#signing-in).

| Route | Authentication | Purpose |
|---|---|---|
| `POST /api/auth/token`, `/refresh`, `/logout` on the UI origin | authBuddy: code with PKCE verifier, or renewal cookie, and the UI's `Origin` | Obtain and renew the access token, and sign out of all products |
| `GET /dashboard` | User JWT | Owner-scoped aggregate document/transaction metrics |
| `POST /documents`, `GET /documents`, `GET /documents/{id}` | User JWT | Upload and list/read owned documents |
| `GET /documents/{id}/transactions`, `GET /documents/{id}/download` | User JWT | Read processed transactions and download the original file for an owned document |
| `GET /transactions` | User JWT | Filtered, sorted, paginated owner-scoped history; repeated `tagIds` and `tagMode=AND\|OR` apply an all/any tag condition |
| `GET /transactions/{id}/related-expenses` | User JWT | Latest-snapshot negative expenses with exactly the source counterparty across owned processed documents; source and candidate transaction/document ownership checked |
| `GET /transactions/categories`, `POST /transactions/categories` | User JWT | Read categories or atomically create a personal category and assign it |
| `GET /transactions/{id}/versions`, `PUT /transactions/{id}/category` | User JWT | Read snapshots or update the latest category |
| `GET /transactions/tags`, `GET /transactions/{id}/tags` | User JWT | Read the owner's reusable tags or current assignments for an owned transaction |
| `GET/POST /transactions/rules`, `PUT/DELETE /transactions/rules/{id}` | User JWT | Manage owner-scoped tag rules with an atomic choice about existing transactions |
| `PUT /transactions/{id}` | User JWT | Atomically save optional category change and the complete desired current tag set; returns tag-free transaction plus tags |
| `PUT /internal/documents/{id}/status` | Internal API key | Parser-to-gateway status reporting |
| `/actuator/health`, `/actuator/info`, `/actuator/prometheus` | Service endpoint configuration | Health checks and scraping by the central Prometheus; the UI proxy does not serve `/api/actuator`; parser also exposes `/actuator/metrics` |

The gateway uses stateless Spring Security. It accepts only RS256 tokens from authBuddy's JWKS with issuer `homebuddy-auth` and audience `finanzbuddy`; it also requires the `exp`, `sub`, and `email` claims. It resolves the immutable `sub` account UUID to a local `users` row or creates a new row, and puts the local user id in the principal for ownership checks. Legacy rows are linked to their imported accounts only by the operator link step in the [migration runbook](HOMEBUDDY_IDENTITY_MIGRATION.md#link-legacy-users); a token whose email matches an unlinked row is rejected. A later email claim updates the same row; the stored email is not unique. The configured actuator endpoints are public; user routes require a valid token, and `/internal/**` requires the service-key filter. User document and transaction queries verify ownership before returning data. The internal status endpoint intentionally identifies a document by ID rather than user ownership; its trust boundary is the shared service API key, which must remain server-side and must never be sent to the browser. Original files are accessed through the gateway's owner-checked endpoints, not directly from the browser's S3 credentials.

The history tag query uses repeated bare IDs, for example `GET /transactions?tagIds=4&tagIds=8&tagMode=OR`. AND is the default and requires all distinct selected tags; OR requires at least one. An empty selection applies no tag restriction, and either mode combines with the existing text/date/category filters using AND before counting and pagination. Unknown or foreign tag IDs receive the same generic invalid-selection response.

## Technology stack

| Area | Current implementation |
|---|---|
| Frontend | React 19, TypeScript 7, Vite 8, Tailwind CSS 4, React Router 7, Axios |
| Backend services | Java 25, Spring Boot 4.1.1, Spring Web/Security/Data JPA/Kafka/Actuator, Liquibase |
| Database | PostgreSQL 18 in Docker Compose; H2 is used by the service test suites |
| Object storage | SeaweedFS S3 gateway in Compose, accessed through the MinIO Java client |
| Event transport | Apache Kafka 4.3.2 in single-node KRaft mode in the Compose stack |
| UI runtime | Node 26 build stage and Nginx static runtime |
| Deployment | Docker Compose service file of the central homeBuddy project; the root Traefik terminates HTTPS |

The exact dependency versions and environment-variable defaults live in `ui/package.json`, the module POMs, `docker-compose.yml`, and the application configuration files.

## Local development and deployment

For local development, run `scripts/homebuddy.sh up --build` in the workspace root. The bootstrap creates the internal `finanzbuddy-identity` and `finanzbuddy-metrics` networks, the external `homebuddy-edge` network, and the local certificate authority. `https://finanz.localhost` serves the UI. No other host port is published. The stack fails to start with a message naming the missing network if the bootstrap has not run.

The finanzBuddy UI joins `homebuddy-edge` as `finanzbuddy-ui`, and it joins `finanzbuddy-identity`. The gateway joins `finanzbuddy-identity`, `finanzbuddy-metrics`, and the internal `finanzbuddy-backend` network. It reaches authBuddy's JWKS as `auth` over `finanzbuddy-identity`, which is shared only with authBuddy, so no other stack can reach it. The data services stay on `finanzbuddy-backend`, which no UI joins. The exporter and application services publish no host port; the central Prometheus reaches the gateway, parser, and exporter over `finanzbuddy-metrics`, and the gateway and parser send traces to the central collector over the same network.

## Delivery and releases

finanzBuddy follows the root capability `homebuddy-delivery`: one `ci` check on pull requests to `main` (including the documentation integrity check and the SeaweedFS smoke test), Conventional Commits pull-request titles, and release-please releases. Merging the release pull request tags `vX.Y.Z` and publishes `ghcr.io/rtcryo/finanzbuddy-api-gateway`, `finanzbuddy-parser-service`, and `finanzbuddy-ui` with the tags `X.Y.Z` and `X.Y`, provenance attestations, and the digests in the release notes. The production Compose file runs those images pinned by `FINANZBUDDY_VERSION`; the override file builds them from source for local development. Release pull requests are created with the repository secret `RELEASE_PLEASE_TOKEN`, a fine-grained personal access token limited to this repository (Contents and Pull requests: read and write), because pull requests created with the default `GITHUB_TOKEN` do not trigger CI. The token expires one year after its creation on 2026-11-08, so replace it before 2027-11-08; once it expires, `release.yml` fails at the release-please step and no release pull request appears.

## Repository map

```text
.
├── api-gateway/       # Spring Boot gateway, Liquibase schema, and tests
├── parser-service/    # Spring Boot parser, Liquibase schema, and tests
├── ui/                # React SPA, Nginx runtime, tests, and design system
├── docs/              # Cross-cutting contributor documentation
├── openspec/
│   ├── specs/         # Current capability requirements
│   └── changes/       # Active and archived change plans
└── docker-compose.yml
```

## Change and documentation guidance

- A new document format requires coordinated gateway accepted-type validation, a Kafka topic/listener, parser implementation/configuration, and tests; keep the default support status explicit.
- Changes to table ownership, event payloads/topics, internal authentication, transaction reads/writes, shared migrations, or deployment routing affect cross-service contracts. Review both module implementations and the relevant OpenSpec capabilities.
- Update this architecture document in the same change when service responsibilities, ownership, data flow, security boundaries, or deployment topology materially change.
- For frontend visual or interaction changes, follow [`ui/AGENTS.md`](../ui/AGENTS.md) and [`ui/DESIGN_SYSTEM.md`](../ui/DESIGN_SYSTEM.md); this document is not a UI styling guide.
