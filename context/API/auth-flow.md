# Auth Flow

## Login
1. Frontend posts credentials to `/api/auth/login/`.
2. Serializer authenticates the user.
3. The response returns access and refresh tokens plus the user profile shape.

## Token Refresh
1. Frontend calls `/api/auth/refresh/` with the refresh token.
2. SimpleJWT issues a new access token.

## Logout
1. Frontend posts the refresh token to `/api/auth/logout/`.
2. The token is blacklisted.

## Me Endpoint
1. Frontend calls `/api/auth/me/` to load the current user and role context.
2. The user object is reloaded with `role`, `service`, `batiment`, and `etablissement` joins.
3. `PATCH /api/auth/me/` only allows safe profile fields and service reassignment.
