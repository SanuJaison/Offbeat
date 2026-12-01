import { Server } from 'socket.io';
import { env } from './config/env.js';
import { authenticateAccessToken } from './services/auth.js';

let io;
export function startRealtime(server) {
  io = new Server(server, { cors: { origin(origin, callback) {
    callback(null, !origin || env.origins.includes(origin) || (!env.production && env.origins.length === 0));
  } }, maxHttpBufferSize: 16384, allowRequest(req, callback) {
    const origin = req.headers.origin;
    callback(null, !origin || env.origins.includes(origin) || (!env.production && env.origins.length === 0));
  } });
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (typeof token !== 'string') throw new Error('Missing token');
      const { user, payload } = await authenticateAccessToken(token);
      socket.data = { userId: user.id, sessionId: payload.sid, token, expiresAt: payload.exp * 1000 };
      next();
    } catch { const error = new Error('Sign in to reconnect.'); error.data = { code: 'unauthorized' }; next(error); }
  });
  io.on('connection', (socket) => {
    socket.join(`user:${socket.data.userId}`);
    const expiry = setTimeout(() => socket.disconnect(true), Math.max(0, socket.data.expiresAt - Date.now())); expiry.unref();
    socket.on('disconnect', () => clearTimeout(expiry));
    // Client events cannot join rooms, send messages, or mutate data. All writes use authorized REST routes.
  });
  const audit = setInterval(async () => {
    for (const socket of io?.sockets.sockets.values() || []) {
      try { await authenticateAccessToken(socket.data.token); } catch { socket.disconnect(true); }
    }
  }, 5000); audit.unref();
  return async () => { clearInterval(audit); const current = io; io = undefined; if (current) await new Promise((resolve) => current.close(resolve)); };
}

export async function publishToUser(userId, event, payload) {
  if (!io) return;
  const sockets = await io.in(`user:${userId}`).fetchSockets();
  for (const socket of sockets) {
    try { await authenticateAccessToken(socket.data.token); socket.emit(event, payload); }
    catch { socket.disconnect(true); }
  }
}
export function disconnectSession(sessionId) {
  for (const socket of io?.sockets.sockets.values() || []) if (socket.data.sessionId === String(sessionId)) socket.disconnect(true);
}
export function disconnectUser(userId) {
  for (const socket of io?.sockets.sockets.values() || []) if (socket.data.userId === String(userId)) socket.disconnect(true);
}
