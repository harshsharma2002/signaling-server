import { Server, Socket } from "socket.io";
import { saveMessage, type ChatMessagePayload } from "../lib/messageStore";
import { roomState } from "../lib/roomState"; // ← named export, not getRoomState

export function registerChatHandlers(io: Server, socket: Socket): void {
    socket.on(
        "chat:send",
        async ({ roomId, text }: { roomId: string; text: string }) => {
            try {
                const trimmed = text?.trim();
                if (!trimmed || !roomId) return;

                const identity = socket.data.identity;
                if (!identity) return;

                // ← use roomState.getRoom(), not getRoomState()
                const room = roomState.getRoom(roomId);
                if (!room) return;

                const senderId: string = identity.userId ?? identity.guestId;
                const senderName: string = identity.displayName;
                const sentAt = new Date();

                // ← use getChatExpiryDays(), not room.chatExpiryDays directly
                const chatExpiryDays = roomState.getChatExpiryDays(roomId);
                const expiresAt = new Date(
                    sentAt.getTime() + chatExpiryDays * 24 * 60 * 60 * 1000,
                );

                const messageId = await saveMessage({
                    roomId,
                    senderId,
                    senderName,
                    text: trimmed,
                    sentAt,
                    expiresAt,
                });

                const base: Omit<ChatMessagePayload, "isSelf"> = {
                    messageId,
                    senderId,
                    senderName,
                    text: trimmed,
                    sentAt: sentAt.toISOString(),
                };

                socket.emit("chat:message", { ...base, isSelf: true });
                socket
                    .to(roomId)
                    .emit("chat:message", { ...base, isSelf: false });
            } catch (err) {
                console.error("[chat:send] error:", err);
            }
        },
    );
}
