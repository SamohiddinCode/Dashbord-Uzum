import { Server as SocketIOServer } from "socket.io";
import type { Server as HttpServer } from "http";
import { logger } from "./logger.js";

let io: SocketIOServer | null = null;

export function initSocketIO(httpServer: HttpServer): SocketIOServer {
  io = new SocketIOServer(httpServer, {
    cors: { origin: "*" },
    path: "/api/tg/socket.io",
  });

  io.on("connection", (socket) => {
    logger.info({ id: socket.id }, "Socket.io client connected");
    socket.on("disconnect", () => {
      logger.info({ id: socket.id }, "Socket.io client disconnected");
    });
  });

  return io;
}

export function getSocketIO(): SocketIOServer | null {
  return io;
}
