import type { Server, Socket } from "socket.io";
import { roomState } from "../lib/roomState";
import { getRoomHistory } from "../lib/messageStore"; // ← new import
import { Pool } from "pg";
import * as dotenv from "dotenv";

dotenv.config();

const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false },
});

export function registerRoomHandlers(io: Server, socket: Socket) {
    socket.on("room:join", async ({ roomId }: { roomId: string }) => {
        try {
            const identity = socket.data.identity;

            // ← add chat_expiry_days to the SELECT
            const result = await pool.query(
                `SELECT id, creator_user_id, creator_guest_id, chat_expiry_days
         FROM rooms WHERE id = $1 AND is_active = true`,
                [roomId],
            );

            if (result.rows.length === 0) {
                socket.emit("room:error", {
                    message: "Room not found or has ended",
                });
                return;
            }

            const room = result.rows[0];
            const isCreator =
                (identity.userId && room.creator_user_id === identity.userId) ||
                (identity.guestId &&
                    room.creator_guest_id === identity.guestId);

            const existingParticipants = roomState.getParticipants(roomId);

            // ← pass chatExpiryDays on first creation; ignored on subsequent joins
            roomState.getOrCreateRoom(roomId, room.chat_expiry_days ?? 7);

            roomState.addParticipant(roomId, {
                socketId: socket.id,
                userId: identity.userId,
                guestId: identity.guestId,
                displayName: identity.displayName,
                isMuted: false,
                isCreator,
            });

            socket.join(roomId);
            socket.data.roomId = roomId;

            socket.emit("room:joined", {
                roomId,
                participants: existingParticipants.map((p) => ({
                    socketId: p.socketId,
                    displayName: p.displayName,
                    isMuted: p.isMuted,
                    isCreator: p.isCreator,
                })),
                isCreator,
            });

            // ← send chat history only to the joining socket
            getRoomHistory(roomId)
                .then((history) => {
                    const currentUserId = identity.userId ?? identity.guestId;
                    const historyWithSelf = history.map((msg) => ({
                        ...msg,
                        isSelf: msg.senderId === currentUserId,
                    }));
                    socket.emit("chat:history", historyWithSelf);
                })
                .catch((err) =>
                    console.error(
                        "[room:join] chat history fetch failed:",
                        err,
                    ),
                );

            socket.to(roomId).emit("room:participant-joined", {
                socketId: socket.id,
                displayName: identity.displayName,
                isMuted: false,
                isCreator,
            });

            pool.query(
                `UPDATE room_participants SET joined_at = NOW()
         WHERE room_id = $1 AND (user_id = $2 OR guest_id = $3)
         AND left_at IS NULL`,
                [roomId, identity.userId, identity.guestId],
            ).catch((err) =>
                console.error("[room:join] DB update failed:", err),
            );
        } catch (err) {
            console.error("[room:join] handler error:", err);
            socket.emit("room:error", { message: "Failed to join room" });
        }
    });

    socket.on("disconnect", async () => {
        try {
            const roomId = socket.data.roomId;
            if (!roomId) return;

            const participant = roomState.removeParticipant(roomId, socket.id);
            if (!participant) return;

            io.to(roomId).emit("room:participant-left", {
                socketId: socket.id,
            });

            pool.query(
                `UPDATE room_participants SET left_at = NOW()
         WHERE room_id = $1 AND (user_id = $2 OR guest_id = $3)
         AND left_at IS NULL`,
                [roomId, participant.userId, participant.guestId],
            ).catch((err) =>
                console.error("[disconnect] DB update failed:", err),
            );

            const remaining = roomState.getParticipants(roomId);
            if (remaining.length === 0) {
                pool.query(
                    `UPDATE rooms SET is_active = false, ended_at = NOW() WHERE id = $1`,
                    [roomId],
                ).catch((err) =>
                    console.error("[disconnect] room close failed:", err),
                );
            }
        } catch (err) {
            console.error("[disconnect] handler error:", err);
        }
    });
}
