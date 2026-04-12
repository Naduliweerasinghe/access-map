# AccessMap API

> Classification: **Public-SLIIT**

AccessMap is a robust, structured Node.js Express backend serving a crowdsourced platform designed for rating and discovering accessibility features of public spaces. The core goal of this application is to help people with disabilities easily and safely navigate their environment. This repository encompasses full lifecycle authentication, dedicated accessibility tracking routes, integrated map logic, comprehensive unit/integration testing, and real-time interactive API documentation via Swagger OpenAPI v3.

## 📖 Documentation Navigation

| Document | Description |
|---|---|
| 📘 [**Deployment Report**](docs/DEPLOYMENT.md) | Backend & frontend deployment platforms, setup steps, environment variables, live URLs, and deployment evidence |
| 🧪 [**Testing Instructions**](docs/TESTING.md) | Unit tests, integration tests, performance tests, CI pipeline, and testing environment configuration |

---

## Live Deployment

| Resource | URL |
|---|---|
| **Frontend App** | [https://access-map-af.vercel.app](https://access-map-af.vercel.app) |
| **Backend API** | [https://access-map-8cwx.onrender.com](https://access-map-8cwx.onrender.com) |
| **Interactive API Docs** | [https://access-map-8cwx.onrender.com/docs/](https://access-map-8cwx.onrender.com/docs/) |
| **Health Check** | [https://access-map-8cwx.onrender.com/api/v1/health](https://access-map-8cwx.onrender.com/api/v1/health) |

## System Architecture & Key Components

- **User & Authentication System**: Complete user lifecycle via JWT Bearer-token authentication with robust validations.
- **Location Discovery & Reviews**: Integration with mapping data (OpenStreetMap) alongside customized coordinate discovery routines.
- **Accessibility Management & Verification**: Granular control schemas allowing users to register, analyze, and rate locations based on diverse disability access criteria.
- **Community & Moderation System**: An engagement-driven scoring infrastructure that rewards users for maintaining active, accurate locale ratings.
- **Real-Time Notifications**: WebSocket-powered in-app notification system using Socket.IO for instant alerts across 11 event types.
- **Interactive API Documentation**: Clean, dynamically-hosted testing environment delivered natively via Swagger OpenAPI v3.

## Tech Stack

- **Runtime**: Node.js
- **Framework**: Express.js
- **Database**: MongoDB with Mongoose ODM
- **Real-Time**: Socket.IO
- **Security**: jsonwebtoken (JWT), bcryptjs, CORS
- **File Storage**: GridFS (MongoDB)
- **Documentation**: Swagger UI Express, Swagger-JSDoc
- **Testing**: Jest, Supertest, Artillery
- **CI/CD**: GitHub Actions

## Folder Structure Overview

```text
├── api/
│   ├── src/
│   │   ├── config/           # Centralized configuration (Swagger, DB, gridfs, multer, jwt, websocket)
│   │   ├── controllers/      # Route request/response handlers
│   │   ├── middleware/       # Custom middleware (Auth guarding, Error handling, Logging)
│   │   ├── models/           # Data definitions / ORM Schemas
│   │   ├── routes/           # Defined HTTP endpoints & Swagger documentation mapping
│   │   ├── services/         # Business logic and external API integrations
│   │   ├── utils/            # Helper functions (gamification, etc.)
│   │   ├── validator/        # Request validation logic
│   │   └── server.js         # Active Express application & listener instance
│   ├── package.json          # Dependency definitions and scripts
│   └── .env                  # Environment variables
├── web/                      # React (Vite) frontend application
├── tests/
│   ├── unit/                 # Unit test suites (11 test files)
│   ├── integration/          # Integration test suites (11 test files)
│   ├── performance/          # Artillery load test configuration
│   ├── UI/                   # UI test suites
│   └── helpers/              # Test helper utilities
├── docs/
│   ├── DEPLOYMENT.md         # Deployment report
│   ├── TESTING.md            # Testing instructions
│   └── screenshots/          # Deployment evidence screenshots
├── .github/workflows/        # GitHub Actions CI pipeline
└── README.md                 # This file
```

## Setup Instructions

### 1. Requirements
Ensure you have the following installed:
- **Node.js** v20+ LTS
- **npm** v10+
- **MongoDB** v7+ (local instance or MongoDB Atlas URI)

### 2. Installation

```bash
# Clone the repository
git clone https://github.com/Naduliweerasinghe/access-map.git
cd access-map

# Install backend dependencies
cd api
npm install

# Install frontend dependencies
cd ../web
npm install
```

### 3. Environment Configuration
Create a `.env` file within your `api` directory:

```properties
PORT=5002

MONGO_URI=your_mongodb_connection_string_here

JWT_ACCESS_SECRET=your_jwt_access_secret_key
JWT_REFRESH_SECRET=your_jwt_refresh_secret_key
JWT_ACCESS_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=7d

SMTP_USER=your_smtp_user_here
SMTP_PASS=your_smtp_password_here

GOOGLE_MAPS_API_KEY=your_google_maps_api_key_here
OAUTH_GOOGLE_CLIENT_ID=your_google_oauth_client_id_here

CLIENT_URL=http://localhost:5173
API_URL=http://localhost:5002/api/v1
```

Create a `.env` file within your `web` directory:

```properties
VITE_API_URL=http://localhost:5002/api/v1
VITE_WS_URL=http://localhost:5002
VITE_GOOGLE_CLIENT_ID=your_google_oauth_client_id_here
```

### 4. How To Run Locally

```bash
# Start the backend (development mode with hot reload)
cd api
npm run dev

# In a separate terminal, start the frontend
cd web
npm run dev
```

### 5. Seed an Admin Account

```bash
cd api
npm run seed:admin
```

Optional environment variables for custom admin details:

```properties
ADMIN_SEED_EMAIL=admin@example.com
ADMIN_SEED_PASSWORD=Admin@12345
ADMIN_SEED_FIRST_NAME=System
ADMIN_SEED_LAST_NAME=Admin
```

If a user with the same email already exists, the seeder upgrades that user to role `admin`.

---

## API Endpoint Documentation

### Uniform Response Format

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

### Authentication

All protected endpoints require a Bearer token in the `Authorization` header:

```
Authorization: Bearer <access_token>
```

Tokens are obtained via the `/api/v1/auth/login` or `/api/v1/auth/register` endpoints.

---

### 🔐 Authentication Endpoints

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `POST` | `/api/v1/auth/register` | ✗ | Register a new user |
| `POST` | `/api/v1/auth/login` | ✗ | User login |
| `POST` | `/api/v1/auth/google-login` | ✗ | Sign in with Google |
| `POST` | `/api/v1/auth/github-login` | ✗ | Sign in with GitHub |
| `POST` | `/api/v1/auth/refresh-token` | ✗ | Refresh access token (uses HTTP-only cookie) |
| `POST` | `/api/v1/auth/logout` | ✗ | Logout (clears refresh cookie) |
| `POST` | `/api/v1/auth/forgot-password` | ✗ | Request password reset email |
| `POST` | `/api/v1/auth/reset-password` | ✗ | Reset password using email token |
| `POST` | `/api/v1/auth/change-password` | ✔ | Change password (authenticated) |
| `GET` | `/api/v1/auth/verify-email` | ✗ | Verify email via token |
| `POST` | `/api/v1/auth/2fa/enable` | ✔ | Initiate 2FA setup (QR code) |
| `POST` | `/api/v1/auth/2fa/verify` | ✗ | Verify 2FA token |
| `POST` | `/api/v1/auth/2fa/disable` | ✔ | Disable 2FA |

<details>
<summary><strong>Example: Register</strong></summary>

**Request:**
```http
POST /api/v1/auth/register
Content-Type: application/json

{
  "firstName": "John",
  "lastName": "Doe",
  "email": "john@example.com",
  "password": "StrongP@ssw0rd!"
}
```

**Response (201):**
```json
{
  "success": true,
  "message": "User registered successfully",
  "data": {
    "user": {
      "_id": "664abc123def456789",
      "email": "john@example.com",
      "firstName": "John",
      "lastName": "Doe",
      "role": "user"
    },
    "accessToken": "eyJhbGciOiJIUzI1NiIs..."
  }
}
```
</details>

<details>
<summary><strong>Example: Login</strong></summary>

**Request:**
```http
POST /api/v1/auth/login
Content-Type: application/json

{
  "email": "john@example.com",
  "password": "StrongP@ssw0rd!"
}
```

**Response (200):**
```json
{
  "success": true,
  "message": "Login successful",
  "data": {
    "user": {
      "_id": "664abc123def456789",
      "email": "john@example.com",
      "role": "user"
    },
    "accessToken": "eyJhbGciOiJIUzI1NiIs..."
  }
}
```
</details>

---

### 👤 User Endpoints

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/api/v1/users/me` | ✔ | Get current user's profile |
| `PATCH` | `/api/v1/users/me` | ✔ | Update profile (firstName, lastName, phone, accessibilityNeeds) |
| `POST` | `/api/v1/users/me/avatar` | ✔ | Upload/update avatar (multipart/form-data) |
| `DELETE` | `/api/v1/users/me/avatar` | ✔ | Remove avatar |
| `GET` | `/api/v1/users/avatar/:fileId` | ✗ | Retrieve avatar image stream |
| `GET` | `/api/v1/users/leaderboard` | ✔ | Get leaderboard (sorted by points) |
| `GET` | `/api/v1/users` | ✔ Admin | List all users (paginated) |
| `GET` | `/api/v1/users/:id` | ✔ | Get user by ID |

<details>
<summary><strong>Example: Get Current User</strong></summary>

**Request:**
```http
GET /api/v1/users/me
Authorization: Bearer eyJhbGciOiJIUzI1NiIs...
```

**Response (200):**
```json
{
  "success": true,
  "data": {
    "_id": "664abc123def456789",
    "email": "john@example.com",
    "firstName": "John",
    "lastName": "Doe",
    "role": "user",
    "stats": {
      "points": 150,
      "badges": ["first_review", "community_post"],
      "level": "Contributor",
      "nextLevel": "Advocate",
      "progress": 50
    }
  }
}
```
</details>

---

### ♿ Accessibility Endpoints

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/api/v1/accessibility/search-osm?q=...` | ✗ | Search OpenStreetMap locations |
| `POST` | `/api/v1/accessibility` | ✔ | Create accessibility profile |
| `GET` | `/api/v1/accessibility/:id` | ✗ | Get profile by ID |
| `PUT` | `/api/v1/accessibility/:id` | ✔ | Update accessibility info |
| `POST` | `/api/v1/accessibility/:id/verify` | ✔ | Submit community verification vote |
| `GET` | `/api/v1/accessibility/:id/verification` | ✗ | Get verification status |
| `POST` | `/api/v1/accessibility/:id/claim` | ✔ | Submit business ownership claim |
| `GET` | `/api/v1/accessibility/business/dashboard` | ✔ | Business owner dashboard |
| `GET` | `/api/v1/accessibility/business/mine` | ✔ | Get user's claimed businesses |
| `GET` | `/api/v1/accessibility/business/claims` | ✔ | Get user's claim history |
| `GET` | `/api/v1/accessibility/admin/claims/pending` | ✔ Admin | Get pending claims |
| `POST` | `/api/v1/accessibility/admin/claims/:claimId/review` | ✔ Admin | Approve/reject a claim |
| `GET` | `/api/v1/accessibility/admin/places` | ✔ Admin | Get all profiles (paginated) |
| `DELETE` | `/api/v1/accessibility/admin/places/:id` | ✔ Admin | Delete a profile |

<details>
<summary><strong>Example: Search OSM Locations</strong></summary>

**Request:**
```http
GET /api/v1/accessibility/search-osm?q=colombo+hospital
```

**Response (200):**
```json
{
  "success": true,
  "data": {
    "count": 3,
    "results": [
      {
        "osmId": "way/123456",
        "name": "National Hospital of Sri Lanka",
        "lat": 6.9271,
        "lon": 79.8612,
        "hasAccessibilityProfile": true,
        "accessibilityProfileId": "664abc..."
      }
    ]
  }
}
```
</details>

---

### 📍 Location Endpoints

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/api/v1/locations` | ✗ | Search database locations |
| `GET` | `/api/v1/locations/nearby?lat=...&lng=...` | ✗ | Find nearby locations |
| `GET` | `/api/v1/locations/category/:cat` | ✗ | Browse by category |
| `GET` | `/api/v1/locations/:id` | ✗ | Get location by ID |
| `POST` | `/api/v1/locations/quick-add` | ✔ | Quick-add a location |
| `POST` | `/api/v1/locations/:id/photos` | ✔ | Upload location photo |
| `GET` | `/api/v1/locations/photos/:fileId` | ✗ | Retrieve photo stream |

---

### ⭐ Review Endpoints

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `POST` | `/api/v1/reviews` | ✔ | Submit a review |
| `PUT` | `/api/v1/reviews/:id` | ✔ | Update a review |
| `DELETE` | `/api/v1/reviews/:id` | ✔ | Delete a review |
| `GET` | `/api/v1/reviews/location/:locationId` | ✗ | Get reviews for a location |
| `PATCH` | `/api/v1/reviews/:id/helpful` | ✔ | Toggle helpful vote |
| `POST` | `/api/v1/reviews/:id/photos` | ✔ | Upload review photo |

<details>
<summary><strong>Example: Submit a Review</strong></summary>

**Request:**
```http
POST /api/v1/reviews
Authorization: Bearer eyJhbGciOiJIUzI1NiIs...
Content-Type: application/json

{
  "locationId": "664abc123def456789",
  "overallRating": 4,
  "categoryRatings": {
    "wheelchair": 5,
    "visual": 3,
    "hearing": 4,
    "cognitive": 4
  },
  "review": {
    "title": "Good accessibility overall",
    "text": "Ramps are well maintained. Braille signage could be improved."
  }
}
```

**Response (201):**
```json
{
  "success": true,
  "message": "Review added successfully",
  "data": {
    "_id": "664def...",
    "locationName": "National Hospital of Sri Lanka",
    "totalReviews": 5,
    "ratings": {
      "overall": { "average": 4.2, "count": 5 }
    }
  }
}
```
</details>

---

### 💬 Community Endpoints

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `POST` | `/api/v1/community` | ✗ | Create a community post (multipart/form-data) |
| `POST` | `/api/v1/community/validate` | ✗ | Validate post content (AI moderation) |
| `GET` | `/api/v1/community` | ✗ | Get community feed |
| `GET` | `/api/v1/community/mine` | ✔ | Get authenticated user's posts |
| `GET` | `/api/v1/community/:id` | ✗ | Get post by ID |
| `PUT` | `/api/v1/community/:id` | ✔ | Update a post |
| `DELETE` | `/api/v1/community/:id` | ✔ | Delete a post |
| `POST` | `/api/v1/community/:id/like` | ✔ | Like/unlike a post (toggle) |
| `POST` | `/api/v1/community/:id/comments` | ✔ | Add a comment |
| `POST` | `/api/v1/community/:id/comments/:commentId/replies` | ✔ | Reply to a comment |
| `POST` | `/api/v1/community/:id/poll/vote` | ✔ | Vote on a poll |
| `GET` | `/api/v1/community/media/:fileId` | ✗ | Retrieve media file stream |

---

### 🔔 Notification Endpoints

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/api/v1/notifications` | ✔ | Get paginated notifications |
| `GET` | `/api/v1/notifications/unread-count` | ✔ | Get unread count |
| `PATCH` | `/api/v1/notifications/:id/read` | ✔ | Mark notification as read |
| `PATCH` | `/api/v1/notifications/read-all` | ✔ | Mark all as read |
| `DELETE` | `/api/v1/notifications/:id` | ✔ | Delete a notification |
| `DELETE` | `/api/v1/notifications/clear-all` | ✔ | Clear all notifications |

**WebSocket Events** (via Socket.IO at the same server URL):

| Event | Direction | Description |
|---|---|---|
| `notification` | Server → Client | Real-time notification push |

<details>
<summary><strong>Example: Get Notifications</strong></summary>

**Request:**
```http
GET /api/v1/notifications?page=1&limit=20
Authorization: Bearer eyJhbGciOiJIUzI1NiIs...
```

**Response (200):**
```json
{
  "success": true,
  "data": {
    "notifications": [
      {
        "_id": "664abc...",
        "type": "review_received",
        "title": "New Review",
        "message": "John Doe left a 4★ review on National Hospital",
        "isRead": false,
        "createdAt": "2026-04-12T05:00:00.000Z"
      }
    ],
    "unreadCount": 3,
    "total": 15,
    "page": 1,
    "hasMore": false
  }
}
```
</details>

---

### 🏥 Health Check

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/api/v1/health` | ✗ | Server health status |

---

## Swagger Documentation URL

Interactive documentation, endpoint testing features, and route summaries are continuously updated and automatically compiled when running the environment context.

### Production (Deployed)
**[https://access-map-8cwx.onrender.com/docs/](https://access-map-8cwx.onrender.com/docs/)**

### Local Development
Once the application is running locally, the docs are served at:
**[http://localhost:5002/docs](http://localhost:5002/docs)**
