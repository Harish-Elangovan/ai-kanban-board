import { io } from "socket.io-client";

let socket = null;
let socketAuth = null;

// One shared connection per signed-in session. Same-origin by default (Vite
// proxies /socket.io in dev); VITE_SOCKET_URL points elsewhere in production.
export function getSocket(auth) {
  if (!auth) return null;
  if (socket && socketAuth === auth) return socket;
  socket?.disconnect();
  socketAuth = auth;
  socket = io(import.meta.env.VITE_SOCKET_URL || undefined, { auth: { token: auth }, transports: ["websocket", "polling"] });
  return socket;
}

export function currentSocketId() {
  return socket?.connected ? socket.id : undefined;
}

export function closeSocket() {
  socket?.disconnect();
  socket = null;
  socketAuth = null;
}
