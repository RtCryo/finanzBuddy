# finanzBuddy

[![CI](https://github.com/RtCryo/finanzBuddy/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/RtCryo/finanzBuddy/actions/workflows/ci.yml)
[![codecov](https://codecov.io/gh/RtCryo/finanzBuddy/branch/main/graph/badge.svg)](https://codecov.io/gh/RtCryo/finanzBuddy)

finanzBuddy is a personal finance document processing platform. Users upload bank statements through a web UI; the API Gateway stores them securely and publishes events over Kafka, and a parser service extracts and normalizes the transactions.

## Architecture

```
UI (React) → API Gateway (Spring Boot) → Kafka → Parser Service (Spring Boot)
                     │                                      │
                     ├── PostgreSQL (users, documents, transactions, outbox)
                     └── SeaweedFS (S3-compatible object storage, original files)
```

The gateway and parser service share one PostgreSQL database and one object-storage bucket. The gateway owns
users/documents/outbox and reads the parser-owned `transactions` table to serve it back to the UI.

## Key capabilities

- **Secure document upload** — authenticated users upload financial documents to S3-compatible object storage (SeaweedFS). CSV is accepted in the MVP (`PDF`/`XML` are recognised but not yet parsed).
- **Transaction extraction** — the parser service consumes upload events, parses the file, and persists normalized transactions.
- **Document tracking** — every document is tracked in PostgreSQL with statuses (`PENDING`, `PROCESSING`, `PROCESSED`, `FAILED`); the UI polls for status.
- **Transaction viewing & file download** — processed documents expose their transactions and let the owner download the original file.
- **Kafka event bus** — successful uploads emit `documents.{type}` events via a transactional outbox.
- **Shared homeBuddy account** — authBuddy handles registration and login; the gateway validates its tokens and keeps local document ownership.
- **Containerized deployment** — Docker Compose stack with Postgres, Kafka, SeaweedFS (S3-compatible object storage), a Kafka Prometheus exporter, the API Gateway, the parser service, and the UI.
- **Central monitoring** — the homeBuddy root stack runs the one Prometheus and Grafana that scrape these services and show the finanzBuddy dashboards.

## Repository structure

```
.
├── api-gateway/       # Spring Boot API Gateway (auth, upload, documents, outbox)
├── parser-service/    # Spring Boot parser (Kafka consumer, CSV parsing, transactions)
├── ui/                # React + TypeScript single-page app
├── docker-compose.yml # Local infrastructure + services stack
└── openspec/          # OpenSpec change tracking
```

For a navigable map of module documentation, implementation areas, current capabilities, and archived changes, see the [documentation map](docs/README.md). Cross-service ownership and data-flow details are in the [architecture guide](docs/ARCHITECTURE.md).

## Quick start (local development)

Run the central homeBuddy stack from the workspace root, in build mode:

```bash
scripts/homebuddy.sh up --build
```

The bootstrap creates the networks and the local certificate authority, generates the secrets in `.env`, and builds the finanzBuddy components from this working tree. Import `secrets/tls/homebuddy-ca.crt` on the device, then open `https://finanz.localhost`. No host port is published; reach a database or the broker with `docker exec`. Start authBuddy before the finanzBuddy UI is used; see the [identity migration runbook](docs/HOMEBUDDY_IDENTITY_MIGRATION.md).

### Monitoring

finanzBuddy has no Prometheus or Grafana of its own. The root homeBuddy stack (`scripts/homebuddy.sh up`
in the workspace root, see its README) runs the central Prometheus and Grafana, which scrape the
API Gateway, the parser service, and the Kafka exporter over the internal `finanzbuddy-metrics`
network. The root bootstrap creates that network.

Open Grafana at <https://monitoring.localhost> and use the **finanzBuddy** folder. Its dashboards (Health
Overview, Application Operations, API Gateway, Parser Service, and Kafka) are provisioned from the
root repository's `monitoring/grafana/dashboards/finanzbuddy/`. Prometheus publishes no host
port; query it from Grafana. The finanzBuddy targets are the jobs `finanzbuddy-api-gateway`,
`finanzbuddy-parser-service`, and `finanzbuddy-kafka-exporter`.

Application file-type labels use the bounded values `CSV`, `PDF`, `XML`, or `OTHER`; no user or
document identifiers, filenames, or financial values are included. The Kafka exporter is reachable
only inside the Compose networks. The UI proxy returns 404 for `/api/actuator`, so metrics are not
served to browsers.

If an earlier checkout ran its own Prometheus and Grafana, remove their old volumes once the central
stack works: `docker volume rm finanzbuddy_prometheus-data finanzbuddy_grafana-data`.

## Deployment (central homeBuddy stack)

finanzBuddy is a service file of the central project `homebuddy` in the workspace root. The root Traefik is the only entry point: it serves `https://finanz.<HOMEBUDDY_DOMAIN>` on the home network with the local homeBuddy certificate authority (see the root README). This repository has no Traefik, no production profile, and no published host port.

- Set `HOMEBUDDY_DOMAIN` in the root `.env` (default `homebuddy.home.arpa`), import `secrets/tls/homebuddy-ca.crt` on every device, and make the host name resolve to the host.
- The central stack is for fresh installations: it creates new, empty volumes and migrates nothing from the earlier finanzBuddy stack, so transactions and statement files of that stack do not appear. Its volumes stay on disk.
- Set `FINANZBUDDY_VERSION` in `.env` to a released version, and run `scripts/homebuddy.sh up` in the root workspace. Deploying and rolling back between releases made for the central stack are the same step. A release made before the move to the central stack cannot run in it: its UI listens on port 80, and the central stack expects 8080. To go back across that boundary, run `scripts/homebuddy.sh down`, check out the previous commits of the four repositories, and start the earlier stacks; their volumes are unchanged, and data entered in the central stack stays in its own volumes.
- Production runs the released images `ghcr.io/rtcryo/finanzbuddy-api-gateway`, `-parser-service`, and `-ui`. The file does not build and fails naming `FINANZBUDDY_VERSION` when the variable is missing. To roll back, set the previous version; if the newer release added a Liquibase changeset, roll that changeset back first, because an older image does not know the newer schema.
- `scripts/homebuddy.sh up --build` builds all three components from the working tree and tags them `finanzbuddy-<component>:dev`.

Per-module build instructions, environment variables, and API examples:

- [`api-gateway/README.md`](api-gateway/README.md)
- [`parser-service/README.md`](parser-service/README.md)
- [`ui/README.md`](ui/README.md)
