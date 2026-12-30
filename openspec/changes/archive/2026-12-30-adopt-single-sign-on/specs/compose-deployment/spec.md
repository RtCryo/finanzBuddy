# Spec Delta

## MODIFIED Requirements

### Requirement: finanzBuddy reaches the homeBuddy identity service
The UI and the API Gateway SHALL join the external, internal-only network `finanzbuddy-identity` defined by the root capability `homebuddy-deployment`, on which authBuddy is reachable as `auth`. Under `/api/auth/`, the UI SHALL forward only the paths `/api/auth/token`, `/api/auth/refresh`, and `/api/auth/logout` and answer everything else with 404. The API Gateway SHALL NOT join `homebuddy-edge`. The gateway SHALL be configured with the identity service's JWKS URI and issuer through environment variables and SHALL NOT require `JWT_SECRET`.

#### Scenario: Sign in through the UI proxy
- **WHEN** the browser exchanges a code at `/api/auth/token` on the finanzBuddy origin
- **THEN** the request reaches authBuddy over `finanzbuddy-identity` and the issued token is accepted by the gateway

#### Scenario: Gateway fetches the signing keys
- **WHEN** the gateway validates a token with an unknown key id
- **THEN** it fetches `http://auth:8080/.well-known/jwks.json` over `finanzbuddy-identity`

#### Scenario: Gateway is not reachable from another stack
- **WHEN** a container of calendarBuddy resolves `finanzbuddy-api-gateway`
- **THEN** the name does not resolve

#### Scenario: Missing network
- **WHEN** the central stack starts on a host where `finanzbuddy-identity` does not exist
- **THEN** startup fails with a message naming the network, and the root bootstrap creates it

#### Scenario: Password through the product's host
- **WHEN** a client requests `/api/auth/login`, `/api/auth/register`, `/api/auth/authorize`, or a path that normalizes to one of them on this origin
- **THEN** the response is 404 and the request does not reach authBuddy

#### Scenario: Cookies and origin
- **WHEN** a browser renews its token through this origin
- **THEN** authBuddy receives the cookie, the `Origin` header, and the client's address, and a cookie it sets reaches the browser unchanged

### Requirement: The UI serves unprivileged on port 8080 behind the edge
The UI SHALL run `nginx-unprivileged` and listen on port 8080. The paths it forwards under `/api/auth/` SHALL go to `http://auth:8080/auth/` and its other `/api/` paths to `http://finanzbuddy-api-gateway:8080` over `finanzbuddy-identity`. It SHALL set the client address from `X-Forwarded-For` for requests from private-range proxies (root decision 9). Its request body limit for `/api/` upload paths SHALL allow the 16 MiB edge limit.

#### Scenario: Upload through the edge
- **WHEN** a signed-in browser uploads a 15 MiB statement through `https://finanz.<HOMEBUDDY_DOMAIN>`
- **THEN** the request passes the edge and the UI and reaches the gateway, which applies its own file size limit

#### Scenario: Client address reaches the gateway
- **WHEN** a device behind the edge sends a request to `/api/`
- **THEN** the gateway receives, in `X-Forwarded-For`, the address that the edge received for the client (root capability `homebuddy-edge`), not the edge's own address
