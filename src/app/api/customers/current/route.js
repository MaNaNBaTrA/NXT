// FILE: src/app/api/customers/current/route.js
import { NextResponse } from 'next/server'
import { auth, currentUser } from '@clerk/nextjs/server'
import connectDB from '@/lib/mongodb'
import Customer from '@/models/Customer'

// GET - Fetch current customer profile
export async function GET() {
  try {
    const { userId } = await auth()
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    await connectDB()

    let customer = await Customer.findOne({ clerkId: userId })

    // Auto-create customer if doesn't exist
    if (!customer) {
      const user = await currentUser()
      customer = await Customer.create({
        clerkId: userId,
        email: user?.emailAddresses?.[0]?.emailAddress || '',
        name: user?.firstName ? `${user.firstName} ${user.lastName || ''}`.trim() : '',
        chatHistory: [],
        currentCart: { items: [], vendorId: null, totalAmount: 0, totalSavings: 0 },
        orders: []
      })
    }

    return NextResponse.json({
      success: true,
      customer: {
        id: customer._id.toString(),
        email: customer.email,
        name: customer.name,
        phone: customer.phone,
        address: customer.address,
        location: customer.location,
        shopAddress: customer.shopAddress,
        preferences: customer.preferences,
        createdAt: customer.createdAt
      }
    })

  } catch (error) {
    console.error('Error fetching customer:', error)
    return NextResponse.json({ error: 'Failed to fetch customer' }, { status: 500 })
  }
}

// PATCH - Update customer profile
export async function PATCH(request) {
  try {
    const { userId } = await auth()
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    await connectDB()
    const body = await request.json()
    const { name, phone, address, location, shopAddress, preferences } = body

    const customer = await Customer.findOne({ clerkId: userId })
    if (!customer) {
      return NextResponse.json({ error: 'Customer not found' }, { status: 404 })
    }

    // Update fields if provided
    if (name !== undefined) customer.name = name
    if (phone !== undefined) customer.phone = phone
    if (address !== undefined) customer.address = address
    if (location !== undefined) customer.location = location
    if (shopAddress !== undefined) customer.shopAddress = shopAddress
    if (preferences !== undefined) {
      customer.preferences = { ...customer.preferences, ...preferences }
    }

    customer.updatedAt = new Date()
    await customer.save()

    return NextResponse.json({
      success: true,
      customer: {
        id: customer._id.toString(),
        email: customer.email,
        name: customer.name,
        phone: customer.phone,
        address: customer.address,
        location: customer.location,
        shopAddress: customer.shopAddress,
        preferences: customer.preferences
      }
    })

  } catch (error) {
    console.error('Error updating customer:', error)
    return NextResponse.json({ error: 'Failed to update customer' }, { status: 500 })
  }
}

// PUT - Full customer update (alternative to PATCH)
export async function PUT(request) {
  return PATCH(request)
}