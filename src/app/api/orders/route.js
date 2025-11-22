// FILE: src/app/api/orders/route.js
import { NextResponse } from 'next/server'
import { auth } from '@clerk/nextjs/server'
import connectDB from '@/lib/mongodb'
import Vendor from '@/models/Vendor'
import Customer from '@/models/Customer'
import Order from '@/models/Order'

// GET - Fetch orders (for vendor or customer)
export async function GET(request) {
  try {
    const { userId } = await auth()
    if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    await connectDB()
    const { searchParams } = new URL(request.url)
    const role = searchParams.get('role') || 'customer'
    const status = searchParams.get('status')

    let orders = []

    if (role === 'vendor') {
      const vendor = await Vendor.findOne({ clerkId: userId })
      if (!vendor) return NextResponse.json({ error: 'Vendor not found' }, { status: 404 })

      const query = { vendorId: vendor._id }
      if (status && status !== 'all') query.status = status

      orders = await Order.find(query)
        .sort({ createdAt: -1 })
        .limit(50)
        .lean()

      // Clear notification flag
      if (vendor.newOrderNotification) {
        vendor.newOrderNotification = false
        await vendor.save()
      }
    } else {
      const customer = await Customer.findOne({ clerkId: userId })
      if (!customer) return NextResponse.json({ error: 'Customer not found' }, { status: 404 })

      orders = await Order.find({ customerId: customer._id })
        .sort({ createdAt: -1 })
        .limit(50)
        .lean()
    }

    // Get vendor/customer details
    const enrichedOrders = await Promise.all(orders.map(async (order) => {
      let vendorInfo = null, customerInfo = null

      if (role === 'customer') {
        const vendor = await Vendor.findById(order.vendorId).select('shopName phone address').lean()
        vendorInfo = vendor ? { name: vendor.shopName, phone: vendor.phone, address: vendor.address } : null
      } else {
        const customer = await Customer.findById(order.customerId).select('name email phone address').lean()
        customerInfo = customer ? { name: customer.name || customer.email, phone: customer.phone, address: customer.address } : null
      }

      return {
        ...order,
        _id: order._id.toString(),
        vendorId: order.vendorId.toString(),
        customerId: order.customerId.toString(),
        vendorInfo,
        customerInfo,
        orderNumber: order._id.toString().slice(-8).toUpperCase()
      }
    }))

    return NextResponse.json({ success: true, orders: enrichedOrders })
  } catch (error) {
    console.error('Error fetching orders:', error)
    return NextResponse.json({ error: 'Failed to fetch orders' }, { status: 500 })
  }
}

// PATCH - Update order status
export async function PATCH(request) {
  try {
    const { userId } = await auth()
    if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    await connectDB()
    const { orderId, status, note } = await request.json()

    if (!orderId || !status) {
      return NextResponse.json({ error: 'Order ID and status required' }, { status: 400 })
    }

    const validStatuses = ['pending', 'confirmed', 'preparing', 'ready', 'delivered', 'cancelled']
    if (!validStatuses.includes(status)) {
      return NextResponse.json({ error: 'Invalid status' }, { status: 400 })
    }

    const order = await Order.findById(orderId)
    if (!order) return NextResponse.json({ error: 'Order not found' }, { status: 404 })

    // Verify vendor owns this order
    const vendor = await Vendor.findOne({ clerkId: userId })
    if (!vendor || order.vendorId.toString() !== vendor._id.toString()) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 403 })
    }

    order.status = status
    order.statusHistory.push({ 
      status, 
      timestamp: new Date(), 
      note: note || `Status updated to ${status}` 
    })
    order.updatedAt = new Date()
    await order.save()

    return NextResponse.json({
      success: true,
      order: {
        ...order.toObject(),
        _id: order._id.toString(),
        orderNumber: order._id.toString().slice(-8).toUpperCase()
      }
    })
  } catch (error) {
    console.error('Error updating order:', error)
    return NextResponse.json({ error: 'Failed to update order' }, { status: 500 })
  }
}