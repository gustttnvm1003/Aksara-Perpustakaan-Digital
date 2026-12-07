import mongoose from 'mongoose'

let connectPromise: Promise<typeof mongoose> | null = null

export function getMongoUri(): string {
  return (process.env.MONGODB_URI || '').trim()
}

export function isMongoConfigured(): boolean {
  const uri = getMongoUri()
  return Boolean(uri && /^mongodb(\+srv)?:\/\//i.test(uri))
}

export function isMongoConnected(): boolean {
  return mongoose.connection.readyState === 1
}

export async function connectMongo(): Promise<typeof mongoose | null> {
  if (!isMongoConfigured()) return null
  if (mongoose.connection.readyState === 1) return mongoose

  if (!connectPromise) {
    const uri = getMongoUri()
    const dbName = (process.env.MONGODB_DB_NAME || 'aksara').trim() || 'aksara'
    connectPromise = mongoose
      .connect(uri, {
        dbName,
        serverSelectionTimeoutMS: 6000,
      })
      .then((conn) => {
        console.log(`[mongodb] Terhubung ke database "${conn.connection.name}"`)
        return conn
      })
      .catch((err) => {
        connectPromise = null
        const msg = err instanceof Error ? err.message : String(err)
        console.warn('[mongodb] Gagal terhubung:', msg)
        throw err
      })
  }

  return connectPromise
}
