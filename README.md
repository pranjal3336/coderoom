# CodeRoom

CodeRoom is a real-time collaborative code editor and shared notes workspace built with Node.js, Express, Socket.io, MongoDB, and React.

## Key Features

- **JWT Authentication:** User signup, login, and protected routes using `bcryptjs` and JSON Web Tokens.
- **Room Management & Role Access:** Create rooms with shareable invite codes (`xxxx-xxxx`), join rooms by code, and enforce `owner`, `editor`, and `viewer` permissions.
- **Real-Time Collaboration:** Live code editing via `@monaco-editor/react`, shared notes, language switching, active user presence, and room chat powered by Socket.io.
- **Debounced Auto-Save:** Batches live edits on the server and saves to MongoDB after 2.5 seconds of inactivity, with immediate flush when the last user leaves a room.
- **Version History:** Save named checkpoints (capped at 20 snapshots per room) and restore previous versions live for all participants in the room.

## Tech Stack

- **Frontend:** React, Vite, Tailwind CSS, `@monaco-editor/react`, `socket.io-client`, Axios, `lucide-react`, `sonner`
- **Backend:** Node.js, Express, Socket.io, Mongoose, `bcryptjs`, `jsonwebtoken`
- **Database:** MongoDB

## Project Structure

```text
coderoom/
├── client/
│   ├── src/
│   │   ├── api/
│   │   ├── components/
│   │   ├── context/
│   │   └── pages/
│   ├── .env.example
│   └── vercel.json
└── server/
    ├── src/
    │   ├── config/
    │   ├── middleware/
    │   ├── models/
    │   ├── routes/
    │   ├── services/
    │   └── sockets/
    └── .env.example
```

## Local Setup

### Prerequisites

- Node.js (v18+)
- MongoDB running locally or a MongoDB Atlas connection string

### 1. Backend Setup

```bash
cd server
npm install
cp .env.example .env
```

Update `server/.env` with your MongoDB URI and a random `JWT_SECRET`, then start the server:

```bash
npm run dev
```

The API and Socket.io server will run on `http://localhost:5000`.

### 2. Frontend Setup

```bash
cd client
npm install
cp .env.example .env
```

Verify `client/.env` points to your backend (`VITE_API_URL=http://localhost:5000/api` and `VITE_SOCKET_URL=http://localhost:5000`), then start Vite:

```bash
npm run dev
```

The app will open on `http://localhost:5173`.

## Deployment Notes

- **Backend (Render / Railway / Fly.io):** Set `PORT`, `MONGO_URI`, `JWT_SECRET`, `JWT_EXPIRES_IN`, and `CLIENT_URL` (set to your deployed frontend URL, or comma-separated origins).
- **Frontend (Vercel):** Set the root directory to `client`, configure `VITE_API_URL` and `VITE_SOCKET_URL` pointing to your deployed backend, and use the included `client/vercel.json` rewrite rule so direct visits or refreshes on `/room/:roomCode` work properly.
