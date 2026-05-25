// src/index.ts
import { createServer } from "http";
import { Server } from "socket.io";
import cors from "cors";
import * as dotenv from "dotenv";
import { registerRoomHandlers } from "./handlers/room";
import { registerSignalingHandlers } from "./handlers/signaling";
import { registerControlHandlers } from "./handlers/controls";
import { resolveIdentity } from "./lib/identity";
import { connectMongo } from "./lib/mongo";
import { registerChatHandlers } from "./handlers/chat";

dotenv.config();

const httpServer = createServer();

process.on("unhandledRejection", (reason) => {
    console.error("Unhandled rejection:", reason);
});
const io = new Server(httpServer, {
    cors: {
        origin: process.env.ALLOWED_ORIGIN ?? "http://localhost:3000",
        methods: ["GET", "POST"],
        credentials: true,
    },
});

console.log(process.env.ALLOWED_ORIGIN);
console.log(process.env.PORT);
// Middleware — runs before every connection is accepted
// Resolve who this socket belongs to before they can do anything
io.use(async (socket, next) => {
    try {
        const sessionToken = socket.handshake.auth.sessionToken ?? null;
        const guestId = socket.handshake.auth.guestId ?? null;
        const displayName = socket.handshake.auth.displayName ?? "Guest";

        const identity = await resolveIdentity(
            sessionToken,
            guestId,
            displayName,
        );

        if (!identity) {
            return next(new Error("Could not resolve identity"));
        }

        // Attach identity to socket for use in handlers
        socket.data.identity = identity;
        next();
    } catch (err) {
        console.error("Identity resolution failed:", err);
        next(new Error("Internal server error"));
    }
});

async function main() {
    await connectMongo();

    io.on("connection", (socket) => {
        console.log(`Socket connected: ${socket.id}`);

        registerRoomHandlers(io, socket);
        registerChatHandlers(io, socket);
        registerSignalingHandlers(io, socket);
        registerControlHandlers(io, socket);

        socket.on("disconnect", () => {
            console.log(`Socket disconnected: ${socket.id}`);
        });
    });

    const PORT = process.env.PORT ?? 3001;
    httpServer.listen(PORT, () => {
        console.log(`Socket server running on port ${PORT}`);
    });
}

main().catch((err) => {
    console.error("Failed to start server:", err);
    process.exit(1);
});
