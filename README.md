# tuk tails API

Express API for the tuk tails storefront. Product, order, feedback, account, and authenticated cart data is stored in MongoDB.

## Local setup

1. Install Node.js 18 or newer.
2. Copy `.env.example` to `.env` and configure `MONGODB_URL`. This can be a local MongoDB connection or a MongoDB Atlas connection. For Atlas, allow the development machine's network address in the Atlas Network Access settings.
3. Replace `ADMIN_ACCESS_KEY` and `JWT_SECRET` with different, randomly generated secrets. Keep `.env` private and never use the example values in a deployed environment.
4. Install dependencies with `npm install`.
5. Start the API with `npm run dev` while developing, or `npm start` normally. The API listens on port `8000` by default.
6. In the frontend, set `VITE_API_URL=http://127.0.0.1:8000` in its `.env` file for local development. Set it to the deployed API URL for a deployed storefront.

The API waits for MongoDB to connect before listening. `GET /health` reports that the process is running; `GET /ready` reports whether the database is connected. Database-backed endpoints return `503` while the service is not ready.

## API overview

- `GET /items` and `GET /items/:id`: list and read public product details.
- `POST /orders`: create an order. Prices and product details are read from MongoDB, not trusted from the browser. Orders may contain up to 12 different products, with a quantity of 1–10 per product.
- `POST /feedback`: submit customer feedback.
- `POST /users` and `POST /users/login`: create an account and sign in; passwords are hashed, and user responses do not expose password hashes or session tokens.
- `/cart`: get, add to, and remove items from a signed-in user's cart. Send the JWT as `Authorization: Bearer <token>`.
- Admin product writes and admin order/feedback reads require the `x-admin-key` header. Check the key at `GET /admin/access`; review orders at `GET /admin/orders` and update status with `PATCH /admin/orders/:id`.

`CLIENT_ORIGIN` and `CLIENT_ORIGINS` accept comma-separated exact origins. The local Vite origins are included for development; add the exact deployed storefront origin in the production environment. Requests from other browser origins are denied.

Order creation, feedback submission, and admin/authentication endpoints have rate limits. Uploaded product images are limited to JPEG, PNG, or WebP files up to 5 MB.

## Tests

Run the API checks with `npm test`. These cover health/readiness responses, local CORS preflight, rejected origins, and behavior when MongoDB is disconnected. They do not require database credentials.
