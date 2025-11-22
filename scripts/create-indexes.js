import mongoose from 'mongoose'
import dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

async function createIndexes() {
  try {
    await mongoose.connect(process.env.MONGODB_URI)
    console.log('Connected to MongoDB')

    const db = mongoose.connection.db
    const vendorsCollection = db.collection('vendors')

    // Create the 2dsphere index
    await vendorsCollection.createIndex({ location: '2dsphere' })
    console.log('✓ Created 2dsphere index on location field')

    // Create text index
    await vendorsCollection.createIndex({ shopName: 'text', description: 'text' })
    console.log('✓ Created text index on shopName and description')

    // Verify indexes
    const indexes = await vendorsCollection.indexes()
    console.log('\nCurrent indexes:')
    indexes.forEach(idx => {
      console.log(`- ${idx.name}:`, JSON.stringify(idx.key))
    })

    await mongoose.connection.close()
    console.log('\nDatabase connection closed')
  } catch (error) {
    console.error('Error creating indexes:', error)
    process.exit(1)
  }
}

createIndexes()