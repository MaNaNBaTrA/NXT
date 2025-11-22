import mongoose from 'mongoose'
import dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

async function migrateProducts() {
  try {
    await mongoose.connect(process.env.MONGODB_URI)
    console.log('Connected to MongoDB')

    const db = mongoose.connection.db
    const productsCollection = db.collection('products')

    // Get all existing products
    const products = await productsCollection.find({}).toArray()
    
    console.log(`\nFound ${products.length} products to migrate\n`)

    let migrated = 0
    let skipped = 0

    for (const product of products) {
      // Check if product already has new schema
      if (product.totalQuantity !== undefined) {
        console.log(`⏭️  Skipping ${product.name} (already migrated)`)
        skipped++
        continue
      }

      // Migrate old schema to new schema
      const updateData = {
        // Map old quantity -> totalQuantity
        totalQuantity: product.quantity || 1,
        totalUnit: product.unit || 'kg',
        
        // Default: Price is per 1 unit (you can adjust this)
        pricePerQuantity: 1,
        pricePerUnit: product.unit || 'kg',
        
        // Map old prices
        basePricePerUnit: product.basePrice || 0,
        sellingPricePerUnit: product.sellingPrice || 0,
        
        // Keep other fields
        inStock: product.isAvailable !== undefined ? product.isAvailable : true,
        updatedAt: new Date()
      }

      await productsCollection.updateOne(
        { _id: product._id },
        { 
          $set: updateData,
          $unset: { 
            quantity: "",
            unit: "", 
            basePrice: "",
            sellingPrice: "",
            isAvailable: ""
          }
        }
      )

      console.log(`✅ Migrated: ${product.name}`)
      console.log(`   Old: ${product.quantity}${product.unit} @ ₹${product.sellingPrice}/${product.unit}`)
      console.log(`   New: ${updateData.totalQuantity}${updateData.totalUnit} @ ₹${updateData.sellingPricePerUnit} per ${updateData.pricePerQuantity}${updateData.pricePerUnit}`)
      migrated++
    }

    console.log(`\n=== MIGRATION COMPLETE ===`)
    console.log(`✅ Migrated: ${migrated} products`)
    console.log(`⏭️  Skipped: ${skipped} products`)

    // Show sample of migrated products
    console.log(`\n=== VERIFICATION ===`)
    const sampleProducts = await productsCollection.find({}).limit(3).toArray()
    sampleProducts.forEach((p, i) => {
      console.log(`\nProduct ${i + 1}: ${p.name}`)
      console.log(`  Total Stock: ${p.totalQuantity} ${p.totalUnit}`)
      console.log(`  Price: ₹${p.sellingPricePerUnit} per ${p.pricePerQuantity}${p.pricePerUnit}`)
      console.log(`  In Stock: ${p.inStock}`)
    })

    await mongoose.connection.close()
    console.log('\nDatabase connection closed')
  } catch (error) {
    console.error('Migration error:', error)
    process.exit(1)
  }
}

migrateProducts()