# AccessMap API

AccessMap is a robust, structured Node.js Express backend serving a crowdsourced platform designed for rating and discovering accessibility features of public spaces. The core goal of this application is to help people with disabilities easily and safely navigate their environment. This repository encompasses full lifecycle authentication, dedicated accessibility tracking routes, integrated map logic, comprehensive unit/integration testing, and real-time interactive API documentation via Swagger OpenAPI v3.

## Live Deployment

| Resource | URL |
|---|---|
| **Interactive API Docs** | [https://access-map-8cwx.onrender.com/docs/](https://access-map-8cwx.onrender.com/docs/) |
| **Health Check** | [https://access-map-8cwx.onrender.com/api/v1/health](https://access-map-8cwx.onrender.com/api/v1/health) |

## System Architecture & Key Components

- **User & Authentication System**: Complete user lifecycle via JWT Bearer-token authentication with robust validations.
- **Location Discovery & Reviews**: Integration with mapping data (OpenStreetMap) alongside customized coordinate discovery routines.
- **Accessibility Management & Verification**: Granular control schemas allowing users to register, analyze, and rate locations based on diverse disability access criteria.
- **Community & Moderation System**: An engagement-driven scoring infrastructure that rewards users for maintaining active, accurate locale ratings.
- **Interactive API Documentation**: Clean, dynamically-hosted testing environment delivered natively via Swagger OpenAPI v3.

## Tech Stack 

- **Runtime**: Node.js
- **Framework**: Express.js
- **Security**: jsonwebtoken (JWT), bcryptjs, CORS
- **Documentation**: Swagger UI Express, Swagger-JSDoc

## Folder Structure Overview

```text
├── api/
│   ├── src/
│   │   ├── config/           # Centralized configuration (Swagger, DB, gridfs, multer, jwt)
│   │   ├── controllers/      # Route request/response handlers
│   │   ├── middleware/       # Custom middleware (Auth guarding, Error handling, Logging)
│   │   ├── models/           # Data definitions / ORM Schemas
│   │   ├── routes/           # Defined HTTP endpoints & Swagger documentation mapping
│   │   ├── services/         # Business logic and external API integrations
│   │   ├── utils/            # Helper functions
│   │   ├── validator/        # Request validation logic
│   │   └── server.js         # Active Express application & listener instance
│   ├── package.json          # Dependency definitions and scripts
│   └── .env                  # Environment variables
├── tests/                    # E2E, Unit, and Integration test suites
└── README.md             # Readme documentation
```

## Setup Instructions

### 1. Requirements
Ensure you possess the latest LTS builds of:
- **Node.js** v14+
- **NPM** (packaged inside Node.js)
- **MongoDB** (local connection or cluster URI)

### 2. Installation
Clone the repository and install dependency maps locally:
```bash
cd api

# Install core dependencies (Express, CORS, JWT, Swagger docs tools, etc.)
npm install
```

### 3. Environment Configuration
Create a `.env` file within your `api` directory duplicating the variables referenced in `.env.example`:

```properties
# .env file

PORT=5001

MONGO_URI=your_mongodb_connection_string_here

JWT_ACCESS_SECRET=your_jwt_access_secret_key
JWT_REFRESH_SECRET=your_jwt_refresh_secret_key
JWT_ACCESS_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=7d

SMTP_USER=your_smtp_user_here
SMTP_PASS=your_smtp_password_here

GOOGLE_MAPS_API_KEY=your_google_maps_api_key_here

OAUTH_GOOGLE_CLIENT_ID=your_google_oauth_client_id_here

API_URL=http://localhost:5001/api
```

### 4. How To Run Locally
Run the server in development iteration format:

```bash
# Starts Node server, watches for updates using Nodemon
npm run dev

# Direct Node boot
npm start
```

## API Architecture

### Uniform Response Format
Responses adhere cleanly to an expected generic envelope assuring fluid frontend absorption:

**Success Responses (200, 201)**
```json
{
  "success": true,
  "message": "Action completed successfully",
  "data": { ... }
}
```

**Error Responses (400, 401, 403, 404, 409, 500)**
```json
{
  "success": false,
  "message": "Action failed",
  "error": "Descriptive reason or invalid request context."
}
```

### API Versioning Explanation
The environment operates under a `v1` prefix framework: `http://localhost:5001/api/v1/`. Breaking changes in the future will shift functionality endpoints towards `/api/v2/`, effectively isolating backward integration failures internally. This guarantees that clients relying on the older architecture can migrate gracefully.

### Authentication Walkthrough (JWT)
The system uses JSON Web Tokens (JWT) for secure authentication.
Access to sensitive resources relies on active **Bearer Authentication**.

1. Trigger an auth action via `POST /api/v1/auth/login`.
2. Extract the returned `token` from the validation `data` block.
3. Include the token as an authorization reference in incoming HTTP header requests mapping protected routes:
```http
Authorization: Bearer <your-jwt-token-here>
```
Any route annotated with `security: - bearerAuth: []` inside the swagger endpoints will require this header.

## Swagger Documentation URL
Interactive documentation, endpoint testing features, and route summaries are continuously updated and automatically compiled when running the environment context.

### Production (Deployed)
**[https://access-map-8cwx.onrender.com/docs/](https://access-map-8cwx.onrender.com/docs/)**

### Local Development
Once the application is running locally, the docs are served at:
 **[http://localhost:5001/docs](http://localhost:5001/docs)**
