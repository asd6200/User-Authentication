# AuthFlow — User Authentication System

Full-stack authentication application built with **React**, **Express**, **MongoDB**, **JWT**, and **bcrypt**.

## Features

- **User Registration** (`POST /api/auth/register`) with validation and duplicate-email protection
- **Password Hashing** with `bcrypt` (12 salt rounds) via Mongoose pre-save hooks
- **Login** (`POST /api/auth/login`) verifying credentials with `bcrypt.compare` and issuing signed JWTs
- **Protected Dashboard Routes** using Express `protect` JWT middleware + React `ProtectedRoute`
- **Logout** (`POST /api/auth/logout`) revoking the JWT server-side (`RevokedToken` TTL store) and clearing client state
- **Token Expiration** (bonus): configurable TTL (`JWT_EXPIRES_IN`), live dashboard countdown timer, `POST /api/auth/refresh`, and automatic logout on `401 TOKEN_EXPIRED`
- **Role-Based Authorization** (bonus): `authorize('admin')` middleware protecting `GET /api/admin/users` (`403 Forbidden` for `user`, `200 OK` for `admin`)

## Demo Admin Account

Automatically seeded on backend startup:
- **Email:** `admin@authflow.dev`
- **Password:** `Admin@1234`

## Running Locally

1. Ensure MongoDB is running (`mongodb://127.0.0.1:27017/auth_system`).
2. Start backend:
   ```bash
   cd server
   npm install
   npm run dev
   ```
3. Start frontend:
   ```bash
   cd client
   npm install
   npm run dev
   ```
4. Open `http://localhost:5173`.
