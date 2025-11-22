import { NextResponse } from 'next/server'
import connectDB from '@/lib/mongodb'
import Vendor from '@/models/Vendor'
import Product from '@/models/Product'

// GET - Fetch all products for a vendor
export async function GET(request) {
  try {
    await connectDB()
    
    const { searchParams } = new URL(request.url)
    const clerkId = searchParams.get('clerkId')
    
    if (!clerkId) {
      return NextResponse.json(
        { error: 'Clerk ID is required' },
        { status: 400 }
      )
    }

    const vendor = await Vendor.findOne({ clerkId })
    
    if (!vendor) {
      return NextResponse.json(
        { error: 'Vendor not found' },
        { status: 404 }
      )
    }

    const products = await Product.find({ vendor: vendor._id }).sort({ createdAt: -1 })

    return NextResponse.json({ products }, { status: 200 })
  } catch (error) {
    console.error('Error fetching products:', error)
    return NextResponse.json(
      { error: 'Failed to fetch products' },
      { status: 500 }
    )
  }
}

// POST - Create a new product
export async function POST(request) {
  try {
    await connectDB()
    
    const body = await request.json()
    const { clerkId, name, imageUrl, quantity, unit, basePrice, sellingPrice, usedBy, category, description } = body

    if (!clerkId) {
      return NextResponse.json(
        { error: 'Clerk ID is required' },
        { status: 400 }
      )
    }

    const vendor = await Vendor.findOne({ clerkId })
    
    if (!vendor) {
      return NextResponse.json(
        { error: 'Vendor not found' },
        { status: 404 }
      )
    }

    // Validate required fields
    if (!name || !imageUrl || !quantity || !unit || !basePrice || !sellingPrice || !usedBy) {
      return NextResponse.json(
        { error: 'All required fields must be provided' },
        { status: 400 }
      )
    }

    // Create new product
    const product = await Product.create({
      vendor: vendor._id,
      name,
      imageUrl,
      quantity: parseFloat(quantity),
      unit,
      basePrice: parseFloat(basePrice),
      sellingPrice: parseFloat(sellingPrice),
      usedBy: new Date(usedBy),
      category: category || 'General',
      description: description || '',
    })

    // Add product to vendor's products array
    vendor.products.push(product._id)
    await vendor.save()

    return NextResponse.json({ product }, { status: 201 })
  } catch (error) {
    console.error('Error creating product:', error)
    return NextResponse.json(
      { error: 'Failed to create product' },
      { status: 500 }
    )
  }
}