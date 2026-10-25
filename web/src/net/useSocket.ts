// useSocket.ts

// Goal: React hook around socket.ts: connect when mounted, close when unmounted.

// Planned:
// - Close in useEffect cleanup (StrictMode mounts twice in dev; without cleanup you get two sockets)
// - Exposes sendJson, sendAudio, connection state (for a "reconnecting..." indicator)
// - Calls an onMessage callback with ServerMsg values from protocol.ts
// - URL: import.meta.env.VITE_WS_URL if set, otherwise same-host /ws (Vite proxies it in dev)
