"use client";

import { io, type Socket } from "socket.io-client";
import { REALTIME_PATH, type ServerToClient } from "./events";

/**
 * One socket.io connection per browser tab, shared by every component.
 * Components listen with `onRealtime(...)`; the connection itself is opened by <RealtimeProvider>.
 */

type Events = ServerToClient & { connect: () => void };
type Handler = (...args: unknown[]) => void;

let socket: Socket | null = null;
let userId: string | null = null;
let connected = false;
const handlers = new Map<string, Set<Handler>>();
const watchers = new Set<() => void>();

function dispatch(event: string, ...args: unknown[]) {
  handlers.get(event)?.forEach((h) => h(...args));
}

function setConnected(next: boolean) {
  if (connected === next) return;
  connected = next;
  watchers.forEach((w) => w());
}

/** Opens the connection for this signed-in user (or keeps the one already open). */
export function connectRealtime(forUser: string) {
  if (socket && userId === forUser) return;
  disconnectRealtime();
  userId = forUser;
  // In production the socket server sits behind the same domain at /socket.io; in dev it has its own port.
  const url = process.env.NEXT_PUBLIC_REALTIME_URL || undefined;
  const s = io(url as string, { path: REALTIME_PATH, withCredentials: true, transports: ["websocket", "polling"] });
  s.on("connect", () => {
    setConnected(true);
    dispatch("connect");
  });
  s.on("disconnect", () => setConnected(false));
  s.onAny((event: string, ...args: unknown[]) => dispatch(event, ...args));
  socket = s;
}

export function disconnectRealtime() {
  socket?.disconnect();
  socket = null;
  userId = null;
  setConnected(false);
}

/** Listens for a server event (or "connect", which also fires after each reconnect). Returns the unsubscribe. */
export function onRealtime<E extends keyof Events>(event: E, handler: Events[E]) {
  const set = handlers.get(event) ?? new Set<Handler>();
  handlers.set(event, set);
  set.add(handler as Handler);
  return () => {
    set.delete(handler as Handler);
  };
}

export const realtimeStatus = {
  subscribe(fn: () => void) {
    watchers.add(fn);
    return () => {
      watchers.delete(fn);
    };
  },
  connected: () => connected,
};
