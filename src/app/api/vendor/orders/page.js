// FILE: src/app/vendor/orders/page.jsx
'use client'
import { useState, useEffect } from 'react'
import { useUser } from '@clerk/nextjs'
import Link from 'next/link'

const STATUS_CONFIG = {
  pending: { label: 'Pending', color: 'bg-yellow-100 text-yellow-800', icon: '⏳' },
  confirmed: { label: 'Confirmed', color: 'bg-blue-100 text-blue-800', icon: '✅' },
  preparing: { label: 'Preparing', color: 'bg-purple-100 text-purple-800', icon: '👨‍🍳' },
  ready: { label: 'Ready', color: 'bg-green-100 text-green-800', icon: '📦' },
  delivered: { label: 'Delivered', color: 'bg-gray-100 text-gray-800', icon: '🎉' },
  cancelled: { label: 'Cancelled', color: 'bg-red-100 text-red-800', icon: '❌' }
}

export default function VendorOrdersPage() {
  const { isLoaded, isSignedIn } = useUser()
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState('all')
  const [updating, setUpdating] = useState(null)

  useEffect(() => {
    if (isLoaded && isSignedIn) fetchOrders()
  }, [isLoaded, isSignedIn, filter])

  const fetchOrders = async () => {
    try {
      const res = await fetch(`/api/orders?role=vendor&status=${filter}`)
      const data = await res.json()
      if (data.success) setOrders(data.orders)
    } catch (e) {
      console.error('Error:', e)
    } finally {
      setLoading(false)
    }
  }

  const updateStatus = async (orderId, newStatus) => {
    setUpdating(orderId)
    try {
      const res = await fetch('/api/orders', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId, status: newStatus })
      })
      const data = await res.json()
      if (data.success) {
        setOrders(prev => prev.map(o => o._id === orderId ? { ...o, status: newStatus } : o))
      }
    } catch (e) {
      alert('Failed to update')
    } finally {
      setUpdating(null)
    }
  }

  const getNextStatus = (current) => {
    const flow = { pending: 'confirmed', confirmed: 'preparing', preparing: 'ready', ready: 'delivered' }
    return flow[current]
  }

  if (!isLoaded) return <div className="p-8 text-center">Loading...</div>
  if (!isSignedIn) return <div className="p-8 text-center">Please sign in</div>

  const pendingCount = orders.filter(o => o.status === 'pending').length

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-gray-800">📋 Orders</h1>
              {pendingCount > 0 && (
                <p className="text-orange-600 text-sm font-medium">
                  🔔 {pendingCount} new order{pendingCount > 1 ? 's' : ''} waiting!
                </p>
              )}
            </div>
            <Link href="/vendor" className="text-green-600 hover:underline">
              ← Back to Dashboard
            </Link>
          </div>

          {/* Filters */}
          <div className="flex gap-2 mt-4 overflow-x-auto pb-2">
            {['all', 'pending', 'confirmed', 'preparing', 'ready', 'delivered', 'cancelled'].map(s => (
              <button
                key={s}
                onClick={() => setFilter(s)}
                className={`px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap transition-all ${
                  filter === s
                    ? 'bg-green-600 text-white'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                {s === 'all' ? 'All Orders' : STATUS_CONFIG[s]?.label || s}
                {s === 'pending' && pendingCount > 0 && (
                  <span className="ml-1 bg-red-500 text-white text-xs px-1.5 rounded-full">
                    {pendingCount}
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Orders List */}
      <div className="max-w-6xl mx-auto px-4 py-6">
        {loading ? (
          <div className="text-center py-12">
            <div className="w-8 h-8 border-4 border-green-600 border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="mt-4 text-gray-500">Loading orders...</p>
          </div>
        ) : orders.length === 0 ? (
          <div className="text-center py-12 bg-white rounded-xl">
            <div className="text-6xl mb-4">📭</div>
            <h3 className="text-xl font-semibold text-gray-700">No orders yet</h3>
            <p className="text-gray-500 mt-2">Orders from customers will appear here</p>
          </div>
        ) : (
          <div className="space-y-4">
            {orders.map(order => {
              const config = STATUS_CONFIG[order.status] || STATUS_CONFIG.pending
              const nextStatus = getNextStatus(order.status)

              return (
                <div key={order._id} className="bg-white rounded-xl shadow-sm border overflow-hidden">
                  {/* Order Header */}
                  <div className="p-4 border-b bg-gray-50 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-lg">#{order.orderNumber}</span>
                        <span className={`px-3 py-1 rounded-full text-sm font-medium ${config.color}`}>
                          {config.icon} {config.label}
                        </span>
                      </div>
                      <p className="text-sm text-gray-500 mt-1">
                        {new Date(order.createdAt).toLocaleString()}
                      </p>
                    </div>

                    {/* Action Buttons */}
                    <div className="flex gap-2">
                      {nextStatus && (
                        <button
                          onClick={() => updateStatus(order._id, nextStatus)}
                          disabled={updating === order._id}
                          className="bg-green-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-green-700 disabled:bg-gray-300 transition-all flex items-center gap-2"
                        >
                          {updating === order._id ? (
                            <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                          ) : (
                            <>
                              {STATUS_CONFIG[nextStatus]?.icon} Mark {STATUS_CONFIG[nextStatus]?.label}
                            </>
                          )}
                        </button>
                      )}
                      {order.status !== 'cancelled' && order.status !== 'delivered' && (
                        <button
                          onClick={() => updateStatus(order._id, 'cancelled')}
                          disabled={updating === order._id}
                          className="border border-red-300 text-red-600 px-4 py-2 rounded-lg text-sm font-medium hover:bg-red-50 transition-all"
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Customer Info */}
                  <div className="p-4 border-b bg-blue-50">
                    <h4 className="font-medium text-blue-800 mb-2">👤 Customer</h4>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-sm">
                      <p><strong>Name:</strong> {order.customerName || order.customerInfo?.name || 'N/A'}</p>
                      <p><strong>Phone:</strong> {order.customerPhone || order.customerInfo?.phone || 'N/A'}</p>
                      <p><strong>Address:</strong> {order.deliveryAddress || 'N/A'}</p>
                    </div>
                    {order.customerNote && (
                      <p className="mt-2 text-sm bg-yellow-100 p-2 rounded">
                        📝 <strong>Note:</strong> {order.customerNote}
                      </p>
                    )}
                  </div>

                  {/* Items */}
                  <div className="p-4">
                    <h4 className="font-medium text-gray-700 mb-3">📦 Items</h4>
                    <div className="space-y-2">
                      {order.items?.map((item, i) => (
                        <div key={i} className="flex justify-between items-center py-2 border-b last:border-0">
                          <div>
                            <p className="font-medium">{item.productName}</p>
                            <p className="text-sm text-gray-500">
                              {item.quantity} {item.unit} × ₹{item.negotiatedPrice?.toFixed(2)}
                              {item.originalPrice > item.negotiatedPrice && (
                                <span className="text-green-600 ml-2">
                                  (was ₹{item.originalPrice?.toFixed(2)})
                                </span>
                              )}
                            </p>
                          </div>
                          <p className="font-semibold">₹{item.totalPrice?.toFixed(2)}</p>
                        </div>
                      ))}
                    </div>

                    {/* Total */}
                    <div className="mt-4 pt-4 border-t flex justify-between items-center">
                      <div>
                        <p className="text-gray-600">Total Amount</p>
                        {order.totalSavings > 0 && (
                          <p className="text-sm text-green-600">
                            Customer saved ₹{order.totalSavings?.toFixed(2)}
                          </p>
                        )}
                      </div>
                      <p className="text-2xl font-bold text-green-700">₹{order.totalAmount?.toFixed(2)}</p>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}