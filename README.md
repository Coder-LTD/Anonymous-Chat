<div align="center">
  <br>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/coderltd-logo.png">
    <source media="(prefers-color-scheme: light)" srcset="assets/coderltd-logo.png">
    <img alt="coder.ltd" src="assets/coderltd-logo.png" width="400" style="background-color:#0d1117;border-radius:8px;padding:16px;">
  </picture>
  <br><br>
  <h3>⚡ Built entirely by <a href="https://coder.ltd">coder.ltd</a> — an autonomous AI coding agent</h3>
  <p><em>This entire project — backend, frontend, Docker config, and this README — was written by AI.</em></p>
</div>

---

# Anonymous Chat — Self-Hostable Anonymous Chat

A fully self-hostable, anonymous one-on-one chat application. Talk to strangers instantly — no accounts, no tracking, no BS.

<p align="center">
  <img src="screenshot.png" alt="Anonymous Chat Screenshot" width="800" style="border-radius:12px;box-shadow:0 4px 20px rgba(0,0,0,0.15);">
</p>

## ✨ Features

- **Random stranger matching** — get paired with someone new with one click
- **Interest tags** — optionally filter by shared interests (`music`, `movies`, `programming`, etc.)
- **Real-time text chat** — instant messaging via WebSockets (Socket.io)
- **Typing indicator** — see when your partner is typing
- **Skip / Next** — move on to a new stranger anytime
- **Auto-reconnect** — gracefully handles connection drops
- **Rate limiting** — prevents abuse with per-IP request limits
- **Fully anonymous** — no logins, no accounts, no personal data collected
- **Mobile responsive** — works on phones, tablets, and desktops
- **Dockerized** — one command to deploy anywhere

---

## 🚀 Quick Start

### Run with Docker (recommended)

```bash
# 1. Clone the repo
git clone https://github.com/<your-username>/anonymous-chat.git
cd anonymous-chat

# 2. Start everything
docker compose up -d

# 3. Open your browser
# → http://localhost:3000
```

That's it. The **client** (React + Nginx) serves on port `3000` and proxies WebSocket connections to the **server** (Node.js + Socket.io) on port `3001`.

---

### Run for Development (no Docker)

You'll need **Node.js 20+** and **npm 10+**.

```bash
# Terminal 1 — Backend
cd server
npm install
npm run dev
# → Server running on http://localhost:3001

# Terminal 2 — Frontend
cd client
npm install
npm run dev
# → Client running on http://localhost:3000
```

The Vite dev server proxies `/socket.io` to the backend automatically — no CORS headaches.

---

## ⚙️ Configuration

### Server environment variables

| Variable   | Default | Description                |
| ---------- | ------- | -------------------------- |
| `PORT`     | `3001`  | Server listen port         |
| `NODE_ENV` | —       | Set to `production` for prod |

### Client environment variables

| Variable           | Default                        | Description              |
| ------------------ | ------------------------------ | ------------------------ |
| `VITE_SOCKET_URL`  | `window.location.origin`       | Socket.io server URL     |

To point the client at a different backend:

```bash
VITE_SOCKET_URL=http://your-server:3001 npm run dev
```

### Rate Limiting

Default: **30 requests per IP per minute**. Adjust in `server/index.js`:

```js
const limiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 30,             // requests per window
});
```

---

## 📁 Project Structure

```
├── docker-compose.yml        # One command to run everything
├── README.md
├── assets/
│   └── coderltd-logo.png
├── screenshot.png
├── server/                   # Node.js + Express + Socket.io
│   ├── Dockerfile
│   ├── package.json
│   └── index.js              # All server logic (~200 lines)
└── client/                   # React 18 + Vite + Tailwind CSS
    ├── Dockerfile
    ├── nginx.conf             # Production Nginx config
    ├── vite.config.js         # Dev server with API proxy
    ├── tailwind.config.js
    ├── package.json
    ├── index.html
    └── src/
        ├── main.jsx           # React entry point
        ├── App.jsx            # Main app — chat UI, matching, typing
        └── index.css          # Tailwind directives
```

---

## 🏭 Deploying to Production

### Option 1: Docker Compose

```bash
docker compose up -d
```

The client container runs Nginx serving static files and proxying WebSocket traffic to the server container. Only port `3000` is public.

### Option 2: Manual + Reverse Proxy

1. **Build the frontend:**
   ```bash
   cd client && npm install && npm run build
   ```

2. **Serve `client/dist/`** with Nginx, Caddy, or any static server.

3. **Proxy `/socket.io/`** to the Node backend.

4. **Start the server:**
   ```bash
   cd server && npm install --production && NODE_ENV=production node index.js
   ```

### Example Nginx config

```nginx
server {
    listen 80;
    server_name chat.example.com;

    root /path/to/client/dist;
    index index.html;

    location / {
        try_files $uri $uri/ /index.html;
    }

    location /socket.io/ {
        proxy_pass http://127.0.0.1:3001;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    }
}
```

---

## 🛠 Tech Stack

| Layer    | Technology                     |
| -------- | ------------------------------ |
| Backend  | Node.js, Express, Socket.io    |
| Frontend | React 18, Vite, Tailwind CSS   |
| Proxy    | Nginx (production)             |
| DevOps   | Docker, docker-compose         |

---

## 🤖 About This Project

This project was **built entirely by [coder.ltd](https://coder.ltd)** — an autonomous AI coding agent. Every line of code, from the WebSocket matching algorithm to the React chat UI and Docker deployment config, was written by AI.

It serves as a showcase of what coder.ltd can produce: a complete, production-ready full-stack application with real-time communication, responsive design, and clean architecture — all from a natural language prompt.

**[Try coder.ltd →](https://coder.ltd)**

---

## 📄 License

MIT — do whatever you want with it.
