# AccessMap — Testing Instruction Report

> Classification: **Public-SLIIT**

This document provides comprehensive instructions for setting up, configuring, and executing all testing suites in the AccessMap project, including unit tests, integration tests, and performance tests.

---

## Table of Contents

- [Testing Environment Configuration](#testing-environment-configuration)
- [Unit Tests](#unit-tests)
- [Integration Tests](#integration-tests)
- [Performance Tests](#performance-tests)
- [CI Pipeline](#ci-pipeline)
- [Test Coverage](#test-coverage)

---

## Testing Environment Configuration

### Prerequisites

| Requirement | Version | Notes |
|---|---|---|
| **Node.js** | v20+ LTS | Required for all test suites |
| **npm** | v10+ | Bundled with Node.js |
| **MongoDB** | v7+ | Local instance or Docker container |
| **Artillery** | Installed via npm | For performance tests only |

### Environment Variables

Tests use a dedicated set of environment variables to isolate the test environment from production. The CI pipeline configures these automatically, but for local testing:

```properties
# Test-specific environment variables (for local testing)
MONGO_URI=mongodb://127.0.0.1:27017/access-map-test
JWT_ACCESS_SECRET=test_jwt_access_secret_local
JWT_REFRESH_SECRET=test_jwt_refresh_secret_local
JWT_ACCESS_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=7d
PORT=10000
```

> [!WARNING]
> **Always use a separate test database** (`access-map-test`) to prevent accidental modification of production or development data.

### Test Framework

| Tool | Purpose |
|---|---|
| **Jest** | Unit and integration test runner with coverage |
| **Supertest** | HTTP assertion library for API endpoint testing |
| **Artillery** | Performance and load testing framework |

---

## Unit Tests

### Location

All unit test files are located in:

```
tests/unit/
├── accessibility.controller.test.js
├── auth.service.test.js
├── basic.test.js
├── community.service.test.js
├── location.controller.test.js
├── location.service.test.js
├── review.controller.test.js
├── review.service.test.js
├── user.avatar.service.test.js
├── user.service.test.js
└── verification.controller.test.js
```

### What Is Tested

- **Authentication Service** (`auth.service.test.js`) — Registration, login, password hashing, JWT generation and verification, token refresh, 2FA flows.
- **User Service** (`user.service.test.js`, `user.avatar.service.test.js`) — Profile CRUD, avatar upload/download/delete via GridFS, leaderboard.
- **Accessibility Controller** (`accessibility.controller.test.js`) — Profile creation, updates, verification, business claims.
- **Review Service & Controller** (`review.service.test.js`, `review.controller.test.js`) — Adding, updating, deleting reviews; average recalculation.
- **Location Service & Controller** (`location.service.test.js`, `location.controller.test.js`) — Search, nearby lookup, category filtering.
- **Community Service** (`community.service.test.js`) — Post creation, feed retrieval, content moderation.
- **Verification Controller** (`verification.controller.test.js`) — Community verification voting, threshold enforcement.

### How to Run

```bash
# Navigate to the api directory
cd api

# Run all unit and integration tests with coverage
npm test
```

This executes the following command under the hood:

```bash
node --experimental-vm-modules node_modules/jest/bin/jest.js --runInBand --coverage --forceExit
```

### Configuration

Jest is configured in `api/package.json`:

```json
{
  "jest": {
    "roots": [
      "<rootDir>/src",
      "<rootDir>/../tests"
    ],
    "testMatch": [
      "<rootDir>/../tests/**/*.test.js"
    ],
    "collectCoverageFrom": [
      "src/**/*.js"
    ],
    "moduleNameMapper": {
      "^supertest$": "<rootDir>/node_modules/supertest",
      "^mongoose$": "<rootDir>/node_modules/mongoose"
    }
  }
}
```

---

## Integration Tests

### Location

All integration test files are located in:

```
tests/integration/
├── adminPlacesFlow.test.js
├── authFlow.test.js
├── avatarFlow.test.js
├── businessClaimFlow.test.js
├── component2Enhancements.test.js
├── createProfile.test.js
├── googleLoginFlow.test.js
├── health.test.js
├── mapDiscoveryFlow.test.js
├── reviewFlow.test.js
└── verificationFlow.test.js
```

### What Is Tested

Integration tests verify end-to-end flows across multiple layers (controller → service → database):

- **Auth Flow** (`authFlow.test.js`) — Full registration → login → token refresh → logout lifecycle.
- **Google Login Flow** (`googleLoginFlow.test.js`) — OAuth integration with Google ID tokens.
- **Profile Creation** (`createProfile.test.js`) — Full accessibility profile creation workflow with OSM integration.
- **Review Flow** (`reviewFlow.test.js`) — Submit review → update → toggle helpful → delete.
- **Business Claim Flow** (`businessClaimFlow.test.js`) — Claim submission → admin review → approval/rejection.
- **Verification Flow** (`verificationFlow.test.js`) — Community verification votes reaching threshold.
- **Avatar Flow** (`avatarFlow.test.js`) — Upload → retrieve → delete avatar images via GridFS.
- **Admin Places** (`adminPlacesFlow.test.js`) — Admin CRUD operations on accessibility profiles.
- **Map Discovery** (`mapDiscoveryFlow.test.js`) — Location search, nearby, and category endpoints.
- **Health Check** (`health.test.js`) — Server health endpoint verification.

### Prerequisites for Local Integration Testing

1. **Start MongoDB locally**:
   ```bash
   # Using Docker (recommended)
   docker run -d --name mongo-test -p 27017:27017 mongo:7
   
   # Or use a local MongoDB installation
   mongod --dbpath /path/to/test/db
   ```

2. **Set the test database URI**:
   ```bash
   export MONGO_URI=mongodb://127.0.0.1:27017/access-map-test
   ```

### How to Run

Integration tests run together with unit tests via the same command:

```bash
cd api
npm test
```

Jest discovers all `*.test.js` files under the `tests/` directory (both `unit/` and `integration/`). The `--runInBand` flag ensures tests execute sequentially to avoid database conflicts.

---

## Performance Tests

### Tool: Artillery

Artillery is used for load and stress testing the API endpoints under simulated traffic.

### Configuration File

```
tests/performance/load-test.yml
```

### Test Profile

The load test applies the following phased traffic pattern:

| Phase | Duration | Arrival Rate | Description |
|---|---|---|---|
| **Warm Up** | 30 seconds | 5 req/sec | Gradual start to warm up connections |
| **Ramp Up** | 60 seconds | 5 → 20 req/sec | Linear ramp to peak load |
| **Sustained Load** | 120 seconds | 20 req/sec | Steady-state stress testing |

**Total Duration**: ~3.5 minutes  
**Approximate Total Requests**: 3,000–4,500

### Endpoints Tested

| Endpoint | Method | Auth Required |
|---|---|---|
| `/api/v1/locations` | `GET` | No |
| `/api/v1/accessibility/search-osm?q=colombo` | `GET` | No |

### Prerequisites

1. **Install dependencies** (if not already done):
   ```bash
   cd api
   npm install
   ```

2. **Start the backend server**:
   ```bash
   # In a separate terminal
   cd api
   npm run dev
   ```

3. **Ensure MongoDB is running** — The server requires an active MongoDB connection.

### How to Run

```bash
cd api

# Run the Artillery load test
npm run test:perf
```

This executes:

```bash
artillery run ../tests/performance/load-test.yml
```

### Interpreting Results

Artillery outputs a summary report with key metrics:

```
All VUs finished. Total time: 3 minutes, 31 seconds

Summary report:
  Scenarios launched:  2625
  Scenarios completed: 2625
  Requests completed:  5250
  
  Response time (msec):
    min: ............................................. 2
    max: ............................................. 1523
    median: .......................................... 45
    p95: ............................................. 312
    p99: ............................................. 892
    
  HTTP codes:
    200: ............................................. 5250
```

Key metrics to monitor:

| Metric | Healthy Threshold |
|---|---|
| **p95 Response Time** | < 500ms |
| **p99 Response Time** | < 1000ms |
| **Error Rate** | 0% |
| **HTTP 200 Success** | 100% of requests |

---

## CI Pipeline

All tests are automated via **GitHub Actions** in `.github/workflows/ci.yml`.

### Pipeline Flow

```
Push/PR to main
    ↓
┌─────────────────────────┐
│  1. Checkout code        │
│  2. Setup Node.js 20     │
│  3. npm ci               │
│  4. Run unit tests       │ ← npm test (Jest + Coverage)
│  5. Run integration tests│ ← same command, uses CI MongoDB
│  6. Start API server     │ ← npm start &
│  7. Wait for health      │ ← wait-on http://127.0.0.1:10000/api/v1/health
│  8. Run load tests       │ ← npm run test:perf (Artillery)
└─────────────────────────┘
```

### CI Environment

| Component | Configuration |
|---|---|
| **Runner** | `ubuntu-latest` |
| **Node.js** | v20 |
| **MongoDB** | v7 (Docker container service) |
| **Database URI** | `mongodb://127.0.0.1:27017/access-map-test` |

### Triggering the Pipeline

The CI pipeline runs automatically on:
- Every **push** to `main`
- Every **pull request** (opened, synchronized, or reopened)

To check the results, navigate to the **Actions** tab in the GitHub repository.

---

## Test Coverage

Coverage reports are generated automatically when running `npm test`. Jest collects coverage from all files under `api/src/**/*.js`.

### Viewing Coverage Locally

After running `npm test`, a coverage report is printed to the terminal and saved to:

```
api/coverage/
├── lcov-report/     # HTML coverage report
├── clover.xml       # XML report for CI tools
└── lcov.info        # LCOV format
```

Open `api/coverage/lcov-report/index.html` in a browser for a detailed interactive report.

---

[← Back to Main README](../README.md)
