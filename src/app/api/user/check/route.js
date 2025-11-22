import { auth } from '@clerk/nextjs/server'
import { NextResponse } from 'next/server'
import connectDB from '@/lib/mongodb'
import User from '@/models/User'
import Customer from '@/models/Customer'
import Vendor from '@/models/Vendor'

export async function GET() {
  console.log('=== /api/user/check called ===')
  
  try {
    const { userId } = await auth()
    console.log('User ID from Clerk:', userId)
    
    if (!userId) {
      console.log('No userId - returning 401')
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    await connectDB()
    console.log('MongoDB connected')
    
    // Check in Users collection
    const user = await User.findOne({ clerkId: userId })
    console.log('User found in Users collection:', user ? 'Yes' : 'No')

    if (!user) {
      return NextResponse.json({ 
        exists: false,
        onboardingCompleted: false,
        role: null,
      })
    }

    // If user exists, get role-specific data
    let roleData = null
    
    if (user.role === 'customer') {
      const customer = await Customer.findOne({ clerkId: userId })
      if (customer) {
        roleData = {
          customerId: customer._id,
          homeAddress: customer.homeAddress,
          location: customer.location,
        }
      }
    } else if (user.role === 'vendor') {
      const vendor = await Vendor.findOne({ clerkId: userId })
      if (vendor) {
        roleData = {
          vendorId: vendor._id,
          shopName: vendor.shopName,
          shopAddress: vendor.shopAddress,
          location: vendor.location,
        }
      }
    }

    return NextResponse.json({ 
      exists: true,
      onboardingCompleted: user.onboardingCompleted,
      role: user.role,
      user: {
        id: user._id,
        clerkId: user.clerkId,
        email: user.email,
        role: user.role,
        ...roleData,
      },
    })
  } catch (error) {
    console.error('=== Error in /api/user/check ===')
    console.error('Error:', error.message)
    
    return NextResponse.json({ 
      error: 'Internal server error',
      details: error.message,
    }, { status: 500 })
  }
}