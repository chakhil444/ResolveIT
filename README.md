# ResolveIT – Support Ticket Management System

ResolveIT is a full-stack support ticket management application built using the MERN stack. It enables customers to raise support tickets, agents to manage assigned tickets, and administrators to oversee users and ticket operations.

## Features

### Authentication and Authorization
- User registration and login.
- JWT-based authentication.
- Role-based access control.
- Protected API routes.
- Password hashing using bcrypt.
- Current user and role verification during authentication.

### Ticket Management
- Create and view support tickets.
- Update ticket status and priority.
- Assign tickets to agents (admin only).
- Search and filter tickets.
- Server-side pagination.
- Ticket statistics.
- Role-based ticket access.

### Comments
- Add comments to tickets.
- View ticket comments.
- Validate comment content.
- Restrict comment access according to user roles and ticket ownership.

### User Management
- Admin-only user listing.
- User pagination.
- Role-based access restrictions.

### Validation and Error Handling
- Request input validation.
- Invalid ID and query parameter handling.
- Pagination limits.
- Ticket status transition validation.
- Authentication and authorization error handling.
- Protection against invalid or expired JWTs.

## Technology Stack

| Component | Technology |
|---|---|
| Frontend | React 19 |
| Build Tool | Vite 6 |
| Backend | Node.js |
| Backend Framework | Express 5 |
| Database | MongoDB Atlas |
| ODM | Mongoose |
| Authentication | JSON Web Tokens |
| Password Hashing | bcryptjs |
| API Testing | Postman |
| Code Review | Frigga CodeZero |

## Project Structure

```text
ResolveIT/
├── client/
│   ├── src/
│   │   ├── assets/
│   │   ├── App.jsx
│   │   ├── App.css
│   │   ├── index.css
│   │   └── main.jsx
│   ├── package.json
│   └── index.html
│
├── server/
│   ├── config/
│   │   └── db.js
│   ├── controllers/
│   │   ├── authController.js
│   │   ├── commentController.js
│   │   ├── ticketController.js
│   │   └── userController.js
│   ├── middleware/
│   │   ├── authMiddleware.js
│   │   └── roleMiddleware.js
│   ├── models/
│   │   ├── Comment.js
│   │   ├── Ticket.js
│   │   └── User.js
│   ├── routes/
│   │   ├── authRoutes.js
│   │   ├── commentRoutes.js
│   │   ├── ticketRoutes.js
│   │   └── userRoutes.js
│   ├── .env.example
│   ├── package.json
│   └── server.js
│
├── .gitignore
└── README.md
```

## Installation and Setup

### Prerequisites

- Node.js and npm
- MongoDB Atlas account or a MongoDB instance
- Git

### 1. Clone the Repository

```bash
git clone <YOUR_GITHUB_REPOSITORY_URL>
cd ResolveIT
```

### 2. Configure the Backend

```bash
cd server
npm install
```

Create a `.env` file inside the `server` directory using `.env.example` as a reference.

Configure the following variables:

```env
PORT=5000
MONGO_URI=your_mongodb_connection_string
JWT_SECRET=your_secure_jwt_secret
```

Use your own MongoDB connection string and a strong, randomly generated JWT secret. Never commit the `.env` file.

### 3. Start the Backend

From the `server` directory:

```bash
npx nodemon server.js
```

The backend runs at:

`http://localhost:5000`

### 4. Configure the Frontend

Open another terminal:

```bash
cd client
npm install
```

### 5. Start the Frontend

```bash
npm run dev
```

The frontend runs at:

`http://localhost:5173`

### 6. Build the Frontend

From the `client` directory:

```bash
npm run build
```
## Application Screenshots

### Login
![Login Page](screenshots/login.png)

### Customer Dashboard
![Customer Dashboard](screenshots/customer-dashboard1.png)
![Customer Dashboard - Additional View](screenshots/customer-dashboard2.png)

### Agent Dashboard
![Agent Dashboard](screenshots/agent-dashboard.png)
![Agent Dashboard - Additional View](screenshots/agent-dashboard1.png)

### Admin Dashboard
![Admin Dashboard](screenshots/admin-dashboard.png)
![Admin Dashboard - Additional View 1](screenshots/admin-dashboard1.png)
![Admin Dashboard - Additional View 2](screenshots/admin-dashboard2.png)
![Admin Dashboard - Additional View 3](screenshots/admin-dashboard3.png)

### Ticket Comments
![Ticket Comments](screenshots/tickets-comments.png)
## User Roles

| Feature | Customer | Agent | Admin |
|---|:---:|:---:|:---:|
| Register and login | Yes | Yes | Yes |
| Create tickets | Yes | Yes | Yes |
| View permitted tickets | Yes | Yes | Yes |
| Update ticket status and priority | No | Assigned tickets | Yes |
| Assign tickets to agents | No | No | Yes |
| Add and view permitted comments | Yes | Yes | Yes |
| View user management | No | No | Yes |

Access is enforced on the backend, not only through frontend visibility.

## API Endpoints

Base URL: `http://localhost:5000`

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/auth/register` | Register a user |
| POST | `/api/auth/login` | Log in |
| GET | `/api/tickets` | Retrieve permitted tickets |
| POST | `/api/tickets` | Create a ticket |
| PUT | `/api/tickets/:id` | Update a ticket |
| PUT | `/api/tickets/:id/assign` | Assign a ticket to an agent |
| GET | `/api/comments/:ticketId` | Retrieve ticket comments |
| POST | `/api/comments/:ticketId` | Add a ticket comment |
| GET | `/api/users` | Retrieve users (admin only) |

Protected endpoints require a valid JWT in the Authorization header:

```text
Authorization: Bearer <your_jwt_token>
```

## Validation and Security Checks

The application includes checks for:

- Missing authentication tokens.
- Invalid and expired JWTs.
- Unauthorized role access.
- Invalid MongoDB ObjectIds.
- Invalid pagination parameters.
- Excessive pagination limits.
- Invalid ticket status and priority values.
- Invalid ticket assignment targets.
- Unauthorized access to other users' tickets and comments.
- Invalid and empty comment messages.
- Invalid ticket status transitions.

## Testing

API workflows and access-control behavior were tested using Postman.

Checks included:

- Authentication and authorization.
- Customer, agent, and admin permissions.
- Ticket creation, retrieval, assignment, and updates.
- Ticket pagination and filtering.
- Comment creation and access restrictions.
- Invalid request data and identifiers.
- JWT validation.
- Ticket status transition rules.

The frontend production build was also verified using `npm run build`, and the main application workflows were checked in the browser.

## CodeZero Review and Development

Frigga CodeZero was used during development to review and improve the application.

Completed review activities included:

1. Reviewing ticket controller security and authentication behavior.
2. Reviewing pagination, search, and filtering implementation.
3. Reviewing and improving frontend application logic.
4. Reviewing mutation controllers, input validation, and status transitions.

Suggested improvements were evaluated, implemented where appropriate, and verified through API checks and frontend testing.

## Current Limitations

- User role and search filtering in the admin dashboard operate on the currently loaded user page.
- Automated test scripts are not currently configured in the package files.

## Future Improvements

- Automated backend and frontend testing.
- Improved global user search and filtering.
- Additional reporting and dashboard analytics.
- More advanced ticket notification features.

## License

This project was developed as part of a software development internship assessment.
