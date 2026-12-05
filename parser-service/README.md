# Parser Service

Consumes `DocumentUploadedEvent` messages from Kafka, downloads the referenced file from S3-compatible object storage (SeaweedFS), parses it, and persists normalized transactions to PostgreSQL. Reports processing status back to the API Gateway.

Documentation map: [parser implementation, capabilities, and history](../docs/README.md#subsystem-map) · [cross-service architecture](../docs/ARCHITECTURE.md).

## Supported Formats

| Format | Status | Default |
|--------|--------|---------|
| CSV    | Implemented | enabled |
| PDF    | Stub (MVP)  | disabled |
| XML    | Stub (MVP)  | disabled |

## Configuration

Configuration is read from `application.yml` and can be overridden with environment variables. The defaults are those of the application itself. In the central stack, `docker-compose.yml` sets the connection values (for example `DB_HOST=postgres`, `KAFKA_BOOTSTRAP_SERVERS=kafka:9092`, and `MINIO_ENDPOINT=http://minio:9000`) and takes the credentials from `finanzBuddy/.env`.

| Environment Variable | Description | Default |
|---------------------|-------------|---------|
| `DB_HOST` | PostgreSQL host | `localhost` |
| `DB_PORT` | PostgreSQL port | `5432` |
| `DB_NAME` | PostgreSQL database | `finanzbuddy` |
| `DB_USER` | PostgreSQL user | `finanzbuddy` |
| `DB_PASSWORD` | PostgreSQL password | `finanzbuddy` |
| `KAFKA_BOOTSTRAP_SERVERS` | Kafka bootstrap servers | `localhost:29092` |
| `MINIO_ENDPOINT` | S3 object-storage endpoint (SeaweedFS) | `http://localhost:9000` |
| `MINIO_ACCESS_KEY` | S3 access key | `minioadmin` |
| `MINIO_SECRET_KEY` | S3 secret key | `minioadmin` |
| `MINIO_BUCKET` | Object-storage bucket | `finanzbuddy-documents` |
| `GATEWAY_BASE_URL` | API Gateway base URL | `http://localhost:8080` |
| `INTERNAL_API_KEY` | Shared internal API key | (empty) |
| `GATEWAY_CONNECT_TIMEOUT` | HTTP connect timeout | `5s` |
| `GATEWAY_READ_TIMEOUT` | HTTP read timeout | `30s` |
| `MANAGEMENT_OPENTELEMETRY_TRACING_EXPORT_OTLP_ENDPOINT` | OTLP/HTTP endpoint for traces; unset exports nothing (see [tracing](../docs/ARCHITECTURE.md#tracing)) | unset; Compose sets `http://homebuddy-alloy:4318/v1/traces` |
| `MANAGEMENT_TRACING_SAMPLING_PROBABILITY` | Share of traces the parser starts itself; consumed records follow the gateway's decision. Compose reads `PARSER_SERVICE_TRACING_SAMPLING_PROBABILITY` | `1.0` |
| `PARSER_FORMAT_CSV` | Enable CSV consumer | `true` |
| `PARSER_FORMAT_PDF` | Enable PDF consumer | `false` |
| `PARSER_FORMAT_XML` | Enable XML consumer | `false` |
| `PARSER_FORMAT_CSV_CHARSET` | Charset for CSV files | `windows-1252` |
| `PARSER_FORMAT_CSV_SEPARATOR` | CSV field separator (`;`, `,`, `tab`, `semicolon`, `comma`) | `;` |
| `PARSER_FORMAT_CSV_MAX_ROWS` | Maximum rows allowed per CSV file | `100000` |
| `PARSER_FORMAT_CSV_LOCALE` | Locale for date parsing | `de-DE` |

## Build

```bash
mvn clean package
```

## Run in the central homeBuddy stack

The parser runs as part of the central stack. From the homeBuddy workspace root, the folder above this repository:

```bash
scripts/homebuddy.sh up --build      # PowerShell: ./scripts/homebuddy.ps1 up --build
```

This builds the finanzBuddy components from this working tree and starts them with their infrastructure. No host port is published. Read the logs with `docker logs finanzbuddy-parser-service`.

## Run Tests

```bash
mvn test
```

## Docker

Build the image alone from this folder:

```bash
docker build -t finanzbuddy/parser-service .
```

In the central stack, `scripts/homebuddy.sh up --build` builds and starts it.

## CSV Format

The CSV parser supports semicolon-separated German bank statement exports as well as English/comma-separated variants. The following columns are mapped:

| CSV column (DE) | CSV column (EN) | Transaction field |
|-----------------|-----------------|-------------------|
| `Buchungstag` | `BookingDate` | booking date |
| `Valutadatum` | `ValueDate` | value date |
| `Betrag` | `Amount` | amount |
| `Waehrung` | `Currency` | currency |
| `Beguenstigter/Zahlungspflichtiger` | `Counterparty` | counterparty |
| `Verwendungszweck` | `Description` | description |
| `Kategorie` | `Category` | category |

### Supported date formats

The parser tries the following formats in order:

1. Locale-specific short date format (configured by `PARSER_FORMAT_CSV_LOCALE`)
2. German `dd.MM.yy`
3. German `dd.MM.yyyy`
4. ISO-like `yyyy-MM-dd`

### Supported amount formats

| Input | Parsed as |
|-------|-----------|
| `-12,50` | `-12.50` |
| `1.234,56` | `1234.56` |
| `1234.56` | `1234.56` |
| `1,234` | `1.234` with the German locale; `1234` with an English locale |
| `1,234.56` | `1234.56` |

Files are read using the configured charset (`windows-1252` by default for German umlauts). UTF-8 Byte Order Marks (BOM) are stripped automatically.

Example German export row:

```csv
"Auftragskonto";"Buchungstag";"Valutadatum";"Buchungstext";"Verwendungszweck";"Glaeubiger ID";"Mandatsreferenz";"Kundenreferenz (End-to-End)";"Sammlerreferenz";"Lastschrift Ursprungsbetrag";"Auslagenersatz Ruecklastschrift";"Beguenstigter/Zahlungspflichtiger";"Kontonummer/IBAN";"BIC (SWIFT-Code)";"Betrag";"Waehrung";"Info";"Kategorie"
"DE12345678901234567890";"23.09.26";"23.09.26";"FOLGELASTSCHRIFT";"Order 123";"DE94ZZZ00000561653";"";"";"";"";"";"AMAZON PAYMENTS EUROPE S.C.A.";"DE87300308801908262006";"TUBDDEDD";"-22,09";"EUR";"Umsatz gebucht";"Einkäufe"
```

## Kafka Topics

- `documents.csv` — consumed when `parser.formats.csv=true`
- `documents.pdf` — consumed when `parser.formats.pdf=true`
- `documents.xml` — consumed when `parser.formats.xml=true`

### Dead Letter Topics

If a record cannot be deserialized or processed after three retries, it is published to the corresponding DLT:

- `documents.csv.dlt`
- `documents.pdf.dlt`
- `documents.xml.dlt`

## Status Reporting

The service reports the following statuses to `PUT /internal/documents/{id}/status` on the API Gateway:

- `PROCESSING` — parsing has started
- `PROCESSED` — parsing finished; sent with `savedTransactions` and `skippedDuplicates` (see Duplicate Handling)
- `FAILED` — parsing failed with an error message

All status calls include the `X-Internal-Api-Key` header when the key is configured.

Status reporting uses the modern `RestClient` with configurable connect/read timeouts and retries failed requests up to 3 times with exponential backoff.
On a `PROCESSED` report, the Gateway applies the owner's current tag rules to the already committed
transactions before it commits the document status. If rule application fails, that status call
fails and the Gateway leaves the document in `PROCESSING`; a retry can complete it. Repeating a
successful `PROCESSED` report does not apply rules again. The parser does not store or evaluate rules.

## Duplicate Handling

Two mechanisms keep data from being stored twice:

- **By document id** — `processed_documents` has one row per document id, so a redelivered Kafka event saves nothing and reports the stored counts again.
- **By transaction content** — the same bank transaction is stored once per user, even when a statement is uploaded again or exports overlap. Two transactions are identical when booking date, value date, amount (normalized to scale 4), currency, counterparty, and description are equal after trimming, with a missing value equal to an empty one. Category and tag edits do not affect identity, and users never match each other.

Identical lines are compared by quantity: only the surplus over the number the owner already has is saved (first lines of the file first), so two equal coffees on one day are kept on first import but not saved again on re-upload. The parser reads the owner's stored key columns for the file's booking-date range (plus rows without a booking date; index `idx_transactions_user_booking_date`) and compares in memory.

The compare-and-insert runs in one transaction behind a per-owner `pg_advisory_xact_lock`, so simultaneous uploads of one owner are processed one after the other and the second sees the first one's rows. Different owners do not block each other. The outcome is written to `processed_documents.saved_count` and `skipped_count` (null for documents processed earlier). A file in which every line is a duplicate ends `PROCESSED` with 0 saved; a file without parseable transactions still fails. Existing stored transactions are never changed.

Deduplication counts every stored transaction of the owner, while history only shows documents the gateway has marked `PROCESSED`. So `processed_documents` also keeps `user_id` and `status_confirmed` (set once the gateway accepts the report). A follow-up migration fills the owner of historic markers from their transactions and queues them for a fresh status report, since a previous report may have been lost. Whenever the parser handles another document of the same owner it re-reports all of that owner's unconfirmed documents with their recorded counts (best effort; failures are only logged), and the dead-letter handler reports `PROCESSED` with the recorded counts for a document that was saved.

`ConcurrentUploadPostgresTest` proves the lock against a real PostgreSQL and runs only when `PARSER_TEST_POSTGRES_URL` is set (optionally `PARSER_TEST_POSTGRES_USER` and `PARSER_TEST_POSTGRES_PASSWORD`).

## Monitoring

Spring Boot Actuator is enabled. Exposed endpoints:

- `/actuator/health` — liveness and readiness probes
- `/actuator/info` — build information
- `/actuator/metrics` — Micrometer metrics
- `/actuator/prometheus` — Prometheus scrape endpoint for the central homeBuddy Prometheus

Custom metrics:

| Metric | Type | Description |
|--------|------|-------------|
| `parser.documents.processed` | Counter (`type`) | Successfully processed documents by file type (`CSV`, `PDF`, `XML`, `OTHER`) |
| `parser.documents.failed` | Counter (`type`) | Failed processing attempts by file type |
| `parser.documents.duplicate` | Counter (`type`) | Duplicate document events ignored by file type |
| `parser.documents.processing.duration` | Timer (`type`) | Document processing duration by file type |
| `parser.transactions.parsed` | Counter (`type`) | Transactions included in successfully persisted documents, by file type |

Use `sum by (type) (rate(parser_transactions_parsed_total[5m]))` for parsed transaction volume per
second and `sum by (type) (rate(parser_documents_processed_total[5m]))` /
`sum by (type) (rate(parser_documents_failed_total[5m]))` for document outcome rates. The
processing-duration timer is cumulative; calculate per-type mean duration as
`sum by (type) (rate(parser_documents_processing_duration_seconds_sum[5m])) / sum by (type)
(rate(parser_documents_processing_duration_seconds_count[5m]))`. Transaction volume counts rows,
not distinct transactions or monetary value. File type is normalized to the bounded values `CSV`,
`PDF`, `XML`, or `OTHER`; metrics have no transaction-, user-, or document-specific labels.

Spring Boot also exposes `http.server.requests` for request rate, duration, and response status.

## Performance

Database writes use Hibernate batch inserts (`spring.jpa.properties.hibernate.jdbc.batch_size=100`) to reduce round-trips for large bank statements.

## Retry & Error Handling

- Failed status reports to the gateway are retried up to 3 times.
- Kafka consumer errors are retried 3 times before the record is moved to the DLT.
- Invalid events and parsing errors are not retried; they mark the document as `FAILED` and go to the DLT.
- Transient storage/database failures are retried 3 times and then sent to the DLT; the gateway status is marked `FAILED` after retries are exhausted.
- Error messages are truncated to 4000 Unicode code points.
