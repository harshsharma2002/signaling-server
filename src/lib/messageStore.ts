import { getDb } from './mongo'

export interface StoredMessage {
  roomId: string
  senderId: string
  senderName: string
  text: string
  sentAt: Date
  expiresAt: Date
}

export interface ChatMessagePayload {
  messageId: string
  senderId: string
  senderName: string
  text: string
  sentAt: string  // ISO string for wire
  isSelf: boolean
}

export async function saveMessage(msg: StoredMessage): Promise<string> {
  const result = await getDb().collection<StoredMessage>('messages').insertOne(msg)
  return result.insertedId.toString()
}

export async function getRoomHistory(roomId: string): Promise<Omit<ChatMessagePayload, 'isSelf'>[]> {
  const messages = await getDb()
    .collection<StoredMessage>('messages')
    .find({ roomId })
    .sort({ sentAt: 1 })
    .toArray()

  return messages.map(m => ({
    messageId: m._id!.toString(),
    senderId: m.senderId,
    senderName: m.senderName,
    text: m.text,
    sentAt: m.sentAt.toISOString(),
  }))
}