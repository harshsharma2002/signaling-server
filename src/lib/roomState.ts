// socket-server/lib/roomState.ts

export type Participant = {
  socketId: string
  userId: string | null      // null for guests
  guestId: string | null
  displayName: string
  isMuted: boolean           // server-authoritative mute state
  isCreator: boolean
}

type Room = {
  roomId: string
  participants: Map<string, Participant>  // socketId → Participant
}

// roomId → Room
const rooms = new Map<string, Room>()

export const roomState = {
  getRoom(roomId: string): Room | undefined {
    return rooms.get(roomId)
  },

  getOrCreateRoom(roomId: string): Room {
    if (!rooms.has(roomId)) {
      rooms.set(roomId, { roomId, participants: new Map() })
    }
    return rooms.get(roomId)!
  },

  addParticipant(roomId: string, participant: Participant): void {
    const room = this.getOrCreateRoom(roomId)
    room.participants.set(participant.socketId, participant)
  },

  removeParticipant(roomId: string, socketId: string): Participant | undefined {
    const room = rooms.get(roomId)
    if (!room) return undefined
    const participant = room.participants.get(socketId)
    room.participants.delete(socketId)
    // clean up empty rooms from memory
    if (room.participants.size === 0) {
      rooms.delete(roomId)
    }
    return participant
  },

  getParticipants(roomId: string): Participant[] {
    const room = rooms.get(roomId)
    if (!room) return []
    return Array.from(room.participants.values())
  },

  setMuted(roomId: string, socketId: string, muted: boolean): boolean {
    const room = rooms.get(roomId)
    if (!room) return false
    const participant = room.participants.get(socketId)
    if (!participant) return false
    participant.isMuted = muted
    return true
  },

  isCreator(roomId: string, socketId: string): boolean {
    const room = rooms.get(roomId)
    if (!room) return false
    return room.participants.get(socketId)?.isCreator ?? false
  },
}