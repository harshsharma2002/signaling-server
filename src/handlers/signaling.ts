// socket-server/handlers/signaling.ts
import type { Server, Socket } from "socket.io";

export function registerSignalingHandlers(io: Server, socket: Socket) {
    // Joiner sends offer to each existing participant
    // targetSocketId is who this offer is for
    socket.on(
        "signal:offer",
        ({
            targetSocketId,
            sdp,
        }: {
            targetSocketId: string;
            sdp: RTCSessionDescriptionInit;
        }) => {
            io.to(targetSocketId).emit("signal:offer", {
                fromSocketId: socket.id,
                sdp,
            });
        },
    );

    // Existing participant sends answer back to the joiner
    socket.on(
        "signal:answer",
        ({
            targetSocketId,
            sdp,
        }: {
            targetSocketId: string;
            sdp: RTCSessionDescriptionInit;
        }) => {
            io.to(targetSocketId).emit("signal:answer", {
                fromSocketId: socket.id,
                sdp,
            });
        },
    );

    // ICE candidates are sent as they are discovered — both directions
    socket.on(
        "signal:ice-candidate",
        ({
            targetSocketId,
            candidate,
        }: {
            targetSocketId: string;
            candidate: RTCIceCandidateInit;
        }) => {
            io.to(targetSocketId).emit("signal:ice-candidate", {
                fromSocketId: socket.id,
                candidate,
            });
        },
    );

    // Screen share started — tell everyone to expect a new track
    // from this peer (triggers renegotiation)
    socket.on("signal:screen-share-started", () => {
        const roomId = socket.data.roomId;
        if (!roomId) return;
        socket.to(roomId).emit("signal:screen-share-started", {
            fromSocketId: socket.id,
        });
    });

    socket.on("signal:screen-share-stopped", () => {
        const roomId = socket.data.roomId;
        if (!roomId) return;
        socket.to(roomId).emit("signal:screen-share-stopped", {
            fromSocketId: socket.id,
        });
    });
}
