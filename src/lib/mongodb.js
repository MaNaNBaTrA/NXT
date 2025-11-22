import mongoose from 'mongoose'

let cached = global.mongoose

if (!cached) {
  cached = global.mongoose = { conn: null, promise: null }
}

async function connectDB() {
  // Check for MONGODB_URI inside the function, not at module level
  const MONGODB_URI = process.env.MONGODB_URI

  if (!MONGODB_URI) {
    console.error('MONGODB_URI is not defined!')
    console.error('Available env vars:', Object.keys(process.env).filter(k => k.includes('MONGO')))
    throw new Error('Please define the MONGODB_URI environment variable in .env.local')
  }

  if (cached.conn) {
    console.log('✅ Using cached MongoDB connection')
    return cached.conn
  }

  if (!cached.promise) {
    const opts = {
      bufferCommands: false,
    }

    console.log('🔄 Creating new MongoDB connection...')
    console.log('📍 Connecting to:', MONGODB_URI.substring(0, 30) + '...')
    
    cached.promise = mongoose.connect(MONGODB_URI, opts)
      .then((mongoose) => {
        console.log('✅ MongoDB connected successfully!')
        return mongoose
      })
      .catch((error) => {
        console.error('❌ MongoDB connection failed:', error.message)
        cached.promise = null
        throw error
      })
  }

  try {
    cached.conn = await cached.promise
  } catch (e) {
    cached.promise = null
    throw e
  }

  return cached.conn
}

export default connectDB