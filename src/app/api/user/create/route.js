import { auth, currentUser } from '@clerk/nextjs/server'
import { NextResponse } from 'next/server'
import connectDB from '@/lib/mongodb'
import User from '@/models/User'
import Customer from '@/models/Customer'
import Vendor from '@/models/Vendor'

export async function POST(request) {
  console.log('=== POST /api/user/create called ===')
  
  try {
    // Step 1: Check authentication
    console.log('Step 1: Checking authentication...')
    
    // Use await auth() instead of just auth()
    const authResult = await auth()
    const userId = authResult?.userId
    
    if (!userId) {
      console.error('❌ No userId found')
      console.error('Auth result:', authResult)
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
    console.log('✅ Authenticated userId:', userId)

    // Step 2: Get Clerk user details
    console.log('Step 2: Getting Clerk user details...')
    const clerkUser = await currentUser()
    if (!clerkUser) {
      console.error('❌ Could not fetch Clerk user')
      return NextResponse.json({ error: 'Could not fetch user details' }, { status: 500 })
    }
    console.log('✅ Clerk user email:', clerkUser.emailAddresses[0]?.emailAddress)

    // Step 3: Parse request body
    console.log('Step 3: Parsing request body...')
    const body = await request.json()
    console.log('✅ Received data:', JSON.stringify(body, null, 2))

    const { role, address, latitude, longitude, shopName } = body

    // Step 4: Validate input
    console.log('Step 4: Validating input...')
    if (!role || (role !== 'customer' && role !== 'vendor')) {
      console.error('❌ Invalid role:', role)
      return NextResponse.json({ error: 'Role must be "customer" or "vendor"' }, { status: 400 })
    }
    if (!latitude || !longitude) {
      console.error('❌ Coordinates missing')
      return NextResponse.json({ error: 'Location coordinates are required' }, { status: 400 })
    }
    if (!address?.fullAddress) {
      console.error('❌ Address missing')
      return NextResponse.json({ error: 'Full address is required' }, { status: 400 })
    }
    if (role === 'vendor' && !shopName) {
      console.error('❌ Shop name missing for vendor')
      return NextResponse.json({ error: 'Shop name is required for vendors' }, { status: 400 })
    }
    console.log('✅ Validation passed')

    // Step 5: Connect to MongoDB
    console.log('Step 5: Connecting to MongoDB...')
    await connectDB()
    console.log('✅ MongoDB connected')

    const email = clerkUser.emailAddresses[0].emailAddress

    // Step 6: Create/Update in Users collection (with location)
    console.log('Step 6: Creating/Updating user in Users collection...')
    let user = await User.findOne({ clerkId: userId })
    
    const userData = {
      role,
      email,
      onboardingCompleted: true,
      location: {
        type: 'Point',
        coordinates: [parseFloat(longitude), parseFloat(latitude)]
      }
    }

    if (user) {
      Object.assign(user, userData)
      await user.save()
      console.log('✅ User updated in Users collection')
    } else {
      user = await User.create({
        clerkId: userId,
        ...userData
      })
      console.log('✅ User created in Users collection')
    }

    // Step 7: Create/Update in role-specific collection
    if (role === 'customer') {
      console.log('Step 7: Creating/Updating customer...')
      
      const customerData = {
        clerkId: userId,
        email,
        homeAddress: {
          street: address.street || '',
          city: address.city || '',
          state: address.state || '',
          zipCode: address.zipCode || '',
          fullAddress: address.fullAddress,
        },
        location: {
          type: 'Point',
          coordinates: [parseFloat(longitude), parseFloat(latitude)],
        },
        chatHistory: [] // Initialize empty chat history
      }

      let customer = await Customer.findOne({ clerkId: userId })
      
      if (customer) {
        Object.assign(customer, customerData)
        await customer.save()
        console.log('✅ Customer updated:', customer._id)
      } else {
        customer = await Customer.create(customerData)
        console.log('✅ Customer created:', customer._id)
      }

      return NextResponse.json({ 
        success: true,
        message: 'Customer profile created successfully',
        user: {
          id: user._id,
          clerkId: user.clerkId,
          role: user.role,
          customerId: customer._id,
        }
      })

    } else if (role === 'vendor') {
      console.log('Step 7: Creating/Updating vendor...')
      
      const vendorData = {
        clerkId: userId,
        email,
        shopName,
        shopAddress: {
          street: address.street || '',
          city: address.city || '',
          state: address.state || '',
          zipCode: address.zipCode || '',
          fullAddress: address.fullAddress,
        },
        location: {
          type: 'Point',
          coordinates: [parseFloat(longitude), parseFloat(latitude)],
        },
      }

      let vendor = await Vendor.findOne({ clerkId: userId })
      
      if (vendor) {
        Object.assign(vendor, vendorData)
        await vendor.save()
        console.log('✅ Vendor updated:', vendor._id)
      } else {
        vendor = await Vendor.create(vendorData)
        console.log('✅ Vendor created:', vendor._id)
      }

      return NextResponse.json({ 
        success: true,
        message: 'Vendor profile created successfully',
        user: {
          id: user._id,
          clerkId: user.clerkId,
          role: user.role,
          vendorId: vendor._id,
        }
      })
    }

  } catch (error) {
    console.error('=== ❌ ERROR ===')
    console.error('Error:', error.message)
    console.error('Stack:', error.stack)
    
    return NextResponse.json({ 
      error: 'Internal server error',
      details: error.message,
    }, { status: 500 })
  }
}