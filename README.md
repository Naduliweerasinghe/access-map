# AccessMap API

AccessMap is a robust, structured Node.js Express backend serving a crowdsourced platform designed for rating and discovering accessibility features of public spaces. The core goal of this application is to help people with disabilities easily and safely navigate their environment. This repository encompasses full lifecycle authentication, dedicated accessibility tracking routes, integrated map logic, comprehensive unit/integration testing, and real-time interactive API documentation via Swagger OpenAPI v3.

## 🌐 Live Deployment

| Resource | URL |
|---|---|
| 📖 **Interactive API Docs** | [https://access-map-8cwx.onrender.com/docs/](https://access-map-8cwx.onrender.com/docs/) |
| � **Health Check** | [https://access-map-8cwx.onrender.com/api/v1/health](https://access-map-8cwx.onrender.com/api/v1/health) |

## �🚀 System Architecture & Key Components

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

PORT=5000
MONGODB_URI=mongodb://localhost:27017/access-map
JWT_SECRET=super_secret_jwt_key_here 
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


## Swagger Documentation URL
Interactive documentation, endpoint testing features, and route summaries are continuously updated and automatically compiled when running the environment context.
👉 **[https://access-map-8cwx.onrender.com/docs/](https://access-map-8cwx.onrender.com/docs/)**

### 🚀 Production (Deployed)
👉 **[https://access-map-8cwx.onrender.com/](https://access-map-8cwx.onrender.com/)**

### 💻 Local Development
Once the application is running locally, the docs are served at:
👉 **[http://localhost:5001/docs](http://localhost:5001/docs)**
