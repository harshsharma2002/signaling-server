// socket-server/handlers/controls.ts
import type { Server, Socket } from "socket.io";
import { roomState } from "../lib/roomState";

export function registerControlHandlers(io: Server, socket: Socket) {
    // Creator mutes a participant
    socket.on(
        "control:mute",
        ({ targetSocketId }: { targetSocketId: string }) => {
            const roomId = socket.data.roomId;
            if (!roomId) return;

            // Only creators can mute
            if (!roomState.isCreator(roomId, socket.id)) {
                socket.emit("control:error", { message: "Not authorized" });
                return;
            }

            // Update server-authoritative state
            roomState.setMuted(roomId, targetSocketId, true);

            // Tell the target their mic is being muted
            io.to(targetSocketId).emit("control:muted-by-creator");

            // Tell everyone else this person is now muted (for UI)
            io.to(roomId).emit("control:participant-muted", {
                socketId: targetSocketId,
            });
        },
    );

    // Creator kicks a participant
    socket.on(
        "control:kick",
        ({ targetSocketId }: { targetSocketId: string }) => {
            const roomId = socket.data.roomId;
            if (!roomId) return;

            if (!roomState.isCreator(roomId, socket.id)) {
                socket.emit("control:error", { message: "Not authorized" });
                return;
            }

            // Tell the target they are being kicked
            io.to(targetSocketId).emit("control:kicked");

            // Give client 500ms to receive the event before disconnecting
            setTimeout(() => {
                const targetSocket = io.sockets.sockets.get(targetSocketId);
                targetSocket?.disconnect(true);
            }, 500);
        },
    );
}
