# 3W Social — Mini Social Post Application

3W Business Full Stack Internship Assignment, Round 1. A TaskPlanet-style social feed:
signup/login, create text and/or image posts, public feed, like + comment with usernames saved.

## Stack
- Frontend: React.js (Vite) + plain CSS (no Tailwind, as instructed)
- Backend: Node.js + Express
- Database: MongoDB (Mongoose) — only **2 collections**: `users` and `posts`
  (likes = array of usernames on the post, comments embedded with username)

## Run locally
```bash
# backend  (http://localhost:5000)
cd backend && npm install && cp .env.example .env   # set MONGODB_URI (Atlas) + JWT_SECRET
npm start
# frontend (http://localhost:5173, proxies /api to :5000)
cd frontend && npm install && npm run dev
```
Without `MONGODB_URI` the API falls back to an in-memory demo store (seeded posts,
demo login `demo@3w.social` / `demo1234`) so the deployed demo works instantly;
set `MONGODB_URI` to a MongoDB Atlas connection string for persistent storage.

## API
| Method | Route | Auth | Purpose |
|---|---|---|---|
| POST | /api/auth/signup | – | Create account |
| POST | /api/auth/login | – | Login |
| GET | /api/posts?page=1&limit=5 | – | Public feed (paginated) |
| POST | /api/posts | ✓ | Create post (text and/or image) |
| POST | /api/posts/:id/like | ✓ | Toggle like (username saved) |
| POST | /api/posts/:id/comments | ✓ | Add comment (username saved) |

Passwords are scrypt-hashed; sessions use signed JWTs. Like/comment update the UI instantly.

## Deployment
- Frontend: Vercel (root `vercel.json` builds `frontend/`)
- Backend: Express app in `backend/` — deployable on Render (`npm start`, set
  `MONGODB_URI` + `JWT_SECRET`); the same app also runs as a Vercel serverless
  function via `api/index.js` for the live demo.
- Database: MongoDB Atlas via `MONGODB_URI`.

Built by Kailash Aghav — https://kailashaghav.vercel.app
