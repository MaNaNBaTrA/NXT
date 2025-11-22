// FILE: src/app/api/vendor/products/route.js
import { NextResponse } from 'next/server'
import { auth } from '@clerk/nextjs/server'
import connectDB from '@/lib/mongodb'
import Vendor from '@/models/Vendor'
import Product from '@/models/Product'

// GET - Fetch all products for a vendor
export async function GET(request) {
  try {
    console.log('🔍 GET /api/vendor/products called')
    
    const { userId } = await auth()
    console.log('User ID from auth:', userId)
    
    if (!userId) {
      console.log('❌ Unauthorized - No userId')
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    await connectDB()
    console.log('✅ Database connected')
    
    const vendor = await Vendor.findOne({ clerkId: userId })
    console.log('Vendor found:', vendor ? vendor.shopName : 'None')
    
    if (!vendor) {
      return NextResponse.json({ error: 'Vendor not found' }, { status: 404 })
    }

    const products = await Product.find({ vendor: vendor._id })
      .sort({ createdAt: -1 })
      .lean()

    console.log(`Found ${products.length} products for vendor ${vendor.shopName}`)

    return NextResponse.json({ success: true, products }, { status: 200 })
  } catch (error) {
    console.error('❌ Error fetching products:', error)
    return NextResponse.json({ 
      error: 'Failed to fetch products',
      details: process.env.NODE_ENV === 'development' ? error.message : undefined
    }, { status: 500 })
  }
}

// POST - Create a new product
export async function POST(request) {
  try {
    console.log('📝 POST /api/vendor/products called')
    
    const { userId } = await auth()
    console.log('User ID from auth:', userId)
    
    if (!userId) {
      console.log('❌ Unauthorized - No userId')
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    await connectDB()
    console.log('✅ Database connected')
    
    const body = await request.json()
    console.log('Received product data:', {
      name: body.name,
      totalQuantity: body.totalQuantity,
      totalUnit: body.totalUnit,
      basePricePerUnit: body.basePricePerUnit,
      sellingPricePerUnit: body.sellingPricePerUnit
    })

    const { 
      name, 
      imageUrl, 
      totalQuantity, 
      totalUnit, 
      pricePerQuantity, 
      pricePerUnit,
      basePricePerUnit, 
      sellingPricePerUnit, 
      usedBy, 
      category, 
      description 
    } = body

    const vendor = await Vendor.findOne({ clerkId: userId })
    console.log('Vendor found:', vendor ? vendor.shopName : 'None')
    
    if (!vendor) {
      return NextResponse.json({ error: 'Vendor not found' }, { status: 404 })
    }

    // Validate required fields
    const missingFields = []
    if (!name) missingFields.push('name')
    if (!imageUrl) missingFields.push('imageUrl')
    if (!totalQuantity) missingFields.push('totalQuantity')
    if (!totalUnit) missingFields.push('totalUnit')
    if (!pricePerQuantity) missingFields.push('pricePerQuantity')
    if (!pricePerUnit) missingFields.push('pricePerUnit')
    if (!basePricePerUnit) missingFields.push('basePricePerUnit')
    if (!sellingPricePerUnit) missingFields.push('sellingPricePerUnit')
    if (!usedBy) missingFields.push('usedBy')

    if (missingFields.length > 0) {
      console.log('❌ Missing fields:', missingFields)
      return NextResponse.json(
        { 
          error: 'Missing required fields',
          missingFields: missingFields
        },
        { status: 400 }
      )
    }

    // Validate numeric values
    const totalQty = parseFloat(totalQuantity)
    const pricePerQty = parseFloat(pricePerQuantity)
    const basePrice = parseFloat(basePricePerUnit)
    const sellingPrice = parseFloat(sellingPricePerUnit)

    if (isNaN(totalQty) || totalQty <= 0) {
      return NextResponse.json(
        { error: 'Total quantity must be a positive number' },
        { status: 400 }
      )
    }

    if (isNaN(pricePerQty) || pricePerQty <= 0) {
      return NextResponse.json(
        { error: 'Price per quantity must be a positive number' },
        { status: 400 }
      )
    }

    if (isNaN(basePrice) || basePrice < 0) {
      return NextResponse.json(
        { error: 'Base price must be a valid number' },
        { status: 400 }
      )
    }

    if (isNaN(sellingPrice) || sellingPrice <= 0) {
      return NextResponse.json(
        { error: 'Selling price must be a positive number' },
        { status: 400 }
      )
    }

    if (sellingPrice < basePrice) {
      return NextResponse.json(
        { error: 'Selling price must be greater than or equal to base price' },
        { status: 400 }
      )
    }

    // Validate date
    const usedByDate = new Date(usedBy)
    if (isNaN(usedByDate.getTime())) {
      return NextResponse.json(
        { error: 'Invalid date format for usedBy' },
        { status: 400 }
      )
    }

    // Create new product
    const productData = {
      vendor: vendor._id,
      name: name.trim(),
      imageUrl: imageUrl.trim(),
      totalQuantity: totalQty,
      totalUnit,
      pricePerQuantity: pricePerQty,
      pricePerUnit,
      basePricePerUnit: basePrice,
      sellingPricePerUnit: sellingPrice,
      usedBy: usedByDate,
      category: category?.trim() || 'General',
      description: description?.trim() || '',
      inStock: true,
    }

    console.log('Creating product with data:', productData)

    const product = await Product.create(productData)

    // Add product to vendor's products array
    if (!vendor.products.includes(product._id)) {
      vendor.products.push(product._id)
      await vendor.save()
    }

    console.log(`✅ Product created: ${product.name} (ID: ${product._id})`)

    return NextResponse.json({ 
      success: true, 
      product,
      message: 'Product added successfully' 
    }, { status: 201 })
  } catch (error) {
    console.error('❌ Error creating product:', error)
    console.error('Error stack:', error.stack)
    
    // Handle mongoose validation errors
    if (error.name === 'ValidationError') {
      const validationErrors = Object.values(error.errors).map(err => err.message)
      return NextResponse.json(
        { 
          error: 'Validation failed',
          details: validationErrors
        },
        { status: 400 }
      )
    }

    return NextResponse.json(
      { 
        error: 'Failed to create product',
        details: process.env.NODE_ENV === 'development' ? error.message : undefined,
        stack: process.env.NODE_ENV === 'development' ? error.stack : undefined
      },
      { status: 500 }
    )
  }
}

// Handle OPTIONS for CORS
export async function OPTIONS(request) {
  return NextResponse.json({}, { status: 200 })
}