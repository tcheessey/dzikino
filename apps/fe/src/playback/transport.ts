import { isServerMessage, readJson, type ClientMessage, type ServerMessage } from "@dzikino/playback-contracts";

export type TransportEvent = ServerMessage | { type: "connected" } | { type: "disconnected" };

export type ConnectPlayback = (listener: (event: TransportEvent) => void) => {
  send(message: ClientMessage): void;
  close(): void;
};

export function connectWebSocket(url: URL, listener: (event: TransportEvent) => void) {
  let socket: WebSocket | undefined;
  let cancelled = false;
  const connected = () => listener({ type: "connected" });
  const disconnected = () => listener({ type: "disconnected" });
  const message = (event: MessageEvent) => {
    if (typeof event.data !== "string") return;
    const data = readJson(event.data);
    if (isServerMessage(data)) listener(data);
  };

  // Strict Mode can clean up this effect before the connection needs to open.
  queueMicrotask(() => {
    if (cancelled) return;
    socket = new WebSocket(url);
    socket.addEventListener("open", connected);
    socket.addEventListener("close", disconnected);
    socket.addEventListener("message", message);
  });

  return {
    send(message: ClientMessage) {
      if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message));
    },
    close() {
      cancelled = true;
      if (!socket) return;
      socket.removeEventListener("open", connected);
      socket.removeEventListener("close", disconnected);
      socket.removeEventListener("message", message);
      socket.close();
      socket = undefined;
    },
  };
}
