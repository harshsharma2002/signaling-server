// socket-server/lib/roomState.ts

export type Participant = {
    socketId: string;
    userId: string | null;
    guestId: string | null;
    displayName: string;
    isMuted: boolean;
    isCreator: boolean;
};

type Room = {
    roomId: string;
    participants: Map<string, Participant>;
    chatExpiryDays: number; // ← new
};

const rooms = new Map<string, Room>();

export const roomState = {
    getRoom(roomId: string): Room | undefined {
        return rooms.get(roomId);
    },

    // ← accepts chatExpiryDays on first creation; ignored on subsequent calls
    getOrCreateRoom(roomId: string, chatExpiryDays = 7): Room {
        if (!rooms.has(roomId)) {
            rooms.set(roomId, {
                roomId,
                participants: new Map(),
                chatExpiryDays,
            });
        }
        return rooms.get(roomId)!;
    },

    // ← new: read chatExpiryDays for use in chat handler
    getChatExpiryDays(roomId: string): number {
        return rooms.get(roomId)?.chatExpiryDays ?? 7;
    },

    addParticipant(roomId: string, participant: Participant): void {
        const room = this.getOrCreateRoom(roomId);
        room.participants.set(participant.socketId, participant);
    },

    removeParticipant(
        roomId: string,
        socketId: string,
    ): Participant | undefined {
        const room = rooms.get(roomId);
        if (!room) return undefined;
        const participant = room.participants.get(socketId);
        room.participants.delete(socketId);
        if (room.participants.size === 0) {
            rooms.delete(roomId);
        }
        return participant;
    },

    getParticipants(roomId: string): Participant[] {
        const room = rooms.get(roomId);
        if (!room) return [];
        return Array.from(room.participants.values());
    },

    setMuted(roomId: string, socketId: string, muted: boolean): boolean {
        const room = rooms.get(roomId);
        if (!room) return false;
        const participant = room.participants.get(socketId);
        if (!participant) return false;
        participant.isMuted = muted;
        return true;
    },

    isCreator(roomId: string, socketId: string): boolean {
        const room = rooms.get(roomId);
        if (!room) return false;
        return room.participants.get(socketId)?.isCreator ?? false;
    },
};
