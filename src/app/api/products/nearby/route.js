// FILE: src/app/api/products/nearby/route.js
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

    const nearbyVendors = await Vendor.find({
      location: {
        $near: {
          $geometry: {
            type: 'Point',
            coordinates: customer.location.coordinates
          },
          $maxDistance: radius
        }
      },
      isActive: true
    }).select('_id')

    const vendorIds = nearbyVendors.map(v => v._id)
    const products = await Product.find({
      vendor: { $in: vendorIds },
      isAvailable: true,
      quantity: { $gt: 0 }
    }).populate('vendor', 'shopName location')

    return NextResponse.json({ success: true, products })
  } catch (error) {
    console.error('Error fetching products:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}