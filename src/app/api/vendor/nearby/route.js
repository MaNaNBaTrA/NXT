// FILE: src/app/api/vendor/nearby/route.js
import { NextResponse } from 'next/server'
import { auth } from '@clerk/nextjs/server'
import connectDB from '@/lib/mongodb'
import Customer from '@/models/Customer'
import Vendor from '@/models/Vendor'
import Product from '@/models/Product'

export async function GET(request) {
  try {
    const { userId } = await auth()
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const radius = parseInt(searchParams.get('radius') || '10000')

    await connectDB()
    const customer = await Customer.findOne({ clerkId: userId })

    if (!customer?.location?.coordinates) {
      return NextResponse.json({ error: 'Customer location not found' }, { status: 404 })
    }

    console.log('Customer location:', customer.location.coordinates)

    // Fetch active vendors
    const vendors = await Vendor.find({ isActive: true }).lean()
    console.log(`Found ${vendors.length} active vendors`)

    // For each vendor, fetch their products with new schema
    const vendorsWithProducts = await Promise.all(
      vendors.map(async (vendor) => {
        const products = await Product.find({ 
          vendor: vendor._id,
          inStock: true 
        }).lean()

        // Format products for display
        const formattedProducts = products.map(p => ({
          _id: p._id,
          name: p.name,
          imageUrl: p.imageUrl,
          totalQuantity: p.totalQuantity,
          totalUnit: p.totalUnit,
          pricePerQuantity: p.pricePerQuantity,
          pricePerUnit: p.pricePerUnit,
          sellingPricePerUnit: p.sellingPricePerUnit,
          basePricePerUnit: p.basePricePerUnit,
          category: p.category,
          description: p.description,
          usedBy: p.usedBy,
          inStock: p.inStock,
          // Display price as "₹X per Yunit"
          priceDisplay: `₹${p.sellingPricePerUnit} per ${p.pricePerQuantity}${p.pricePerUnit}`,
        }))

        console.log(`Vendor ${vendor.shopName}: ${formattedProducts.length} products`)

        return {
          ...vendor,
          products: formattedProducts
        }
      })
    )

    const totalProducts = vendorsWithProducts.reduce((sum, v) => sum + v.products.length, 0)
    console.log('Total products found:', totalProducts)

    return NextResponse.json({ 
      success: true, 
      vendors: vendorsWithProducts,
      debug: {
        totalVendors: vendors.length,
        totalProducts: totalProducts
      }
    })
  } catch (error) {
    console.error('Error fetching vendors:', error)
    return NextResponse.json({ 
      error: error.message,
      stack: process.env.NODE_ENV === 'development' ? error.stack : undefined
    }, { status: 500 })
  }
}