# Universal Platform API Documentation

## Base URL
```
http://localhost:3000/api
```

## Authentication
All protected endpoints require a JWT token in the Authorization header:
```
Authorization: Bearer <your_jwt_token>
```

## Auth Endpoints

### POST /auth/register
Register a new user.

**Request:**
```json
{
  "email": "user@example.com",
  "password": "SecurePassword123",
  "firstName": "John",
  "lastName": "Doe"
}
```

### POST /auth/login
Login user.

**Request:**
```json
{
  "email": "user@example.com",
  "password": "SecurePassword123"
}
```

### POST /auth/2fa/setup
Setup two-factor authentication (Protected)

### POST /auth/2fa/verify
Verify 2FA token (Protected)

## Transaction Endpoints

### POST /transactions/create
Create a new transaction (Protected)

### GET /transactions/history
Get user transaction history (Protected)

### POST /transactions/:transactionId/confirm
Confirm and complete transaction (Protected)

## Messaging Endpoints

### POST /messaging/send
Send a message (Protected)

### GET /messaging/conversation/:userId
Get conversation with user (Protected)

## Admin Endpoints

### GET /admin/users
Get all users (Protected, Admin only)

### GET /admin/transactions
Get all transactions (Protected, Admin only)

### GET /admin/disputes
Get all disputes (Protected, Admin only)

### POST /admin/disputes/:disputeId/resolve
Resolve a dispute (Protected, Admin only)
