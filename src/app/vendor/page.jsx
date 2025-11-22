'use client'

import { useUser, useClerk } from '@clerk/nextjs'
import { useRouter } from 'next/navigation'

export default function VendorPage() {
  const { user } = useUser()
  const { signOut } = useClerk()
  const router = useRouter()

  return (
    <div className="min-h-screen bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto">
        <div className="bg-white rounded-lg shadow-lg p-8">

          {/* Header + Logout */}
          <div className="flex justify-between items-center">
            <h1 className="text-3xl font-bold mb-6">Vendor Dashboard</h1>
            <button
              onClick={() => signOut(() => router.push('/'))}
              className="bg-red-500 text-white px-4 py-2 rounded-lg hover:bg-red-600 transition"
            >
              Log Out
            </button>
          </div>

          <p className="text-gray-600 mb-4">
            Welcome, {user?.firstName || user?.emailAddresses[0]?.emailAddress}!
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mt-8">

            <div 
              onClick={() => router.push('/vendor/stock')}
              className="p-6 border-2 border-gray-200 rounded-lg hover:border-green-500 hover:shadow-lg transition-all cursor-pointer"
            >
              <div className="text-3xl mb-4">📦</div>
              <h3 className="text-xl font-semibold mb-2">Check Stock</h3>
              <p className="text-gray-600">View and manage your inventory</p>
            </div>

            <div 
              onClick={() => router.push('/vendor/add-item')}
              className="p-6 border-2 border-gray-200 rounded-lg hover:border-blue-500 hover:shadow-lg transition-all cursor-pointer"
            >
              <div className="text-3xl mb-4">➕</div>
              <h3 className="text-xl font-semibold mb-2">Add Item</h3>
              <p className="text-gray-600">Add new products to inventory</p>
            </div>

            <div className="p-6 border-2 border-gray-200 rounded-lg hover:border-purple-500 hover:shadow-lg transition-all cursor-pointer">
              <div className="text-3xl mb-4">📊</div>
              <h3 className="text-xl font-semibold mb-2">Orders</h3>
              <p className="text-gray-600">View and manage customer orders</p>
            </div>

            <div className="p-6 border-2 border-gray-200 rounded-lg hover:border-orange-500 hover:shadow-lg transition-all cursor-pointer">
              <div className="text-3xl mb-4">🏪</div>
              <h3 className="text-xl font-semibold mb-2">Shop Settings</h3>
              <p className="text-gray-600">Update shop details and address</p>
            </div>

          </div>
        </div>
      </div>
    </div>
  )
}
