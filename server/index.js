const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const cors = require("cors");
const rateLimit = require("express-rate-limit");

const app = express();
const server = http.createServer(app);

// Rate limiting: 30 connections per IP per minute
const limiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many requests, please try again later." },
  keyGenerator: (req) => req.ip,
});

app.use(cors());
app.use(limiter);
app.use(express.json());

app.get("/health", (_req, res) => {
  res.json({ status: "ok" });
});

const io = new Server(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"],
  },
  pingTimeout: 30000,
  pingInterval: 10000,
});

// ── State ────────────────────────────────────────────────────────────────────

const waitingQueue = []; // { socketId, interests: Set<string> }

// Map from socket ID to partner socket ID (bidirectional)
const partnerships = new Map(); // socketId -> partnerSocketId

// ── Helpers ──────────────────────────────────────────────────────────────────

function findMatch(socketId, interests) {
  if (waitingQueue.length === 0) return null;

  if (interests.size === 0) {
    // No interests — pair with the first waiting stranger (FIFO)
    return waitingQueue.shift();
  }

  // Find first waiting user with at least one shared interest
  for (let i = 0; i < waitingQueue.length; i++) {
    const entry = waitingQueue[i];
    if (entry.interests.size === 0) continue;
    for (const interest of interests) {
      if (entry.interests.has(interest)) {
        // Remove from queue and return
        waitingQueue.splice(i, 1);
        return entry;
      }
    }
  }
  return null; // No interest match found
}

function removeFromQueue(socketId) {
  const idx = waitingQueue.findIndex((e) => e.socketId === socketId);
  if (idx !== -1) waitingQueue.splice(idx, 1);
}

function getPartner(socketId) {
  const partnerId = partnerships.get(socketId);
  if (!partnerId) return null;
  return io.sockets.sockets.get(partnerId) || null;
}

function breakPartnership(socketId) {
  const partnerId = partnerships.get(socketId);
  if (partnerId) {
    partnerships.delete(partnerId);
    const partnerSocket = io.sockets.sockets.get(partnerId);
    if (partnerSocket) {
      partnerSocket.emit("stranger-disconnected");
    }
  }
  partnerships.delete(socketId);
}

// ── Socket Events ────────────────────────────────────────────────────────────

io.on("connection", (socket) => {
  console.log(`[connect] ${socket.id}`);

  // ── Find a stranger ──────────────────────────────────────────────────────

  socket.on("find-stranger", ({ interests: rawInterests }) => {
    // Clean up any existing partnership first
    breakPartnership(socket.id);
    removeFromQueue(socket.id);

    const interests = new Set(
      (rawInterests || [])
        .map((t) => t.trim().toLowerCase())
        .filter(Boolean)
    );

    const match = findMatch(socket.id, interests);

    if (match) {
      // Paired!
      const partnerId = match.socketId;
      partnerships.set(socket.id, partnerId);
      partnerships.set(partnerId, socket.id);

      const sharedInterests = interests.size > 0 && match.interests.size > 0
        ? [...interests].filter((i) => match.interests.has(i))
        : [];

      socket.emit("matched", { sharedInterests });
      io.to(partnerId).emit("matched", { sharedInterests });

      console.log(`[match] ${socket.id} <-> ${partnerId}`);
    } else {
      // Wait in queue
      waitingQueue.push({ socketId: socket.id, interests });
      socket.emit("waiting");
      console.log(`[queue] ${socket.id} waiting (queue: ${waitingQueue.length})`);
    }
  });

  // ── Send message ─────────────────────────────────────────────────────────

  socket.on("send-message", (text) => {
    if (typeof text !== "string" || text.trim().length === 0) return;
    const trimmed = text.trim().substring(0, 2000); // limit message length
    const partner = getPartner(socket.id);
    if (partner) {
      partner.emit("message", trimmed);
    }
  });

  // ── Typing indicator ─────────────────────────────────────────────────────

  socket.on("typing-start", () => {
    const partner = getPartner(socket.id);
    if (partner) partner.emit("typing-start");
  });

  socket.on("typing-stop", () => {
    const partner = getPartner(socket.id);
    if (partner) partner.emit("typing-stop");
  });

  // ── Stop / find next ─────────────────────────────────────────────────────

  socket.on("stop-chat", () => {
    breakPartnership(socket.id);
    removeFromQueue(socket.id);
    socket.emit("chat-ended");
  });

  // ── Disconnect ───────────────────────────────────────────────────────────

  socket.on("disconnect", () => {
    console.log(`[disconnect] ${socket.id}`);
    breakPartnership(socket.id);
    removeFromQueue(socket.id);
  });
});

// ── Start ────────────────────────────────────────────────────────────────────

const PORT = process.env.PORT || 3001;
server.listen(PORT, "0.0.0.0", () => {
  console.log(`Server listening on port ${PORT}`);
});
