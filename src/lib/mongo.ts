import { MongoClient, Db } from 'mongodb'

let db: Db

export async function connectMongo(): Promise<void> {
  const client = new MongoClient(process.env.MONGODB_URI!)
  await client.connect()
  db = client.db('vcapp')

  // TTL index — MongoDB auto-deletes docs when expiresAt is in the past
  await db.collection('messages').createIndex(
    { expiresAt: 1 },
    { expireAfterSeconds: 0, name: 'ttl_expiry' }
  )

  // Index for efficient room history fetches
  await db.collection('messages').createIndex(
    { roomId: 1, sentAt: 1 },
    { name: 'room_history' }
  )

  console.log('[MongoDB] Connected and indexes ensured')
}

export function getDb(): Db {
  if (!db) throw new Error('MongoDB not connected — call connectMongo() first')
  return db
}