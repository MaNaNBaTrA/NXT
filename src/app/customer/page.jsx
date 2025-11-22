// FILE: src/app/customer/page.jsx
'use client'
import { useState, useEffect } from 'react'
import { useUser } from '@clerk/nextjs'
import ChatInterface from '@/components/ChatInterface'

export default function CustomerPage() {
  const { isLoaded, isSignedIn, user } = useUser()
  const [customer, setCustomer] = useState(null)
  const [vendors, setVendors] = useState([])
  const [products, setProducts] = useState([])
  const [loading, setLoading] = useState(true)
  const [showProfile, setShowProfile] = useState(false)
  const [profileForm, setProfileForm] = useState({ name: '', phone: '', address: '' })
  const [saving, setSaving] = useState(false)
  const [location, setLocation] = useState(null)

  useEffect(() => {
    if (isLoaded && isSignedIn) {
      getLocation()
    }
  }, [isLoaded, isSignedIn])

  const getLocation = () => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const loc = { lat: pos.coords.latitude, lng: pos.coords.longitude }
          setLocation(loc)
          fetchData(loc)
        },
        (err) => {
          console.error('Location error:', err)
          // Default location (Delhi)
          const defaultLoc = { lat: 28.6139, lng: 77.2090 }
          setLocation(defaultLoc)
          fetchData(defaultLoc)
        }
      )
    } else {
      const defaultLoc = { lat: 28.6139, lng: 77.2090 }
      setLocation(defaultLoc)
      fetchData(defaultLoc)
    }
  }

  const fetchData = async (loc) => {
    try {
      // Fetch customer profile
      const customerRes = await fetch('/api/customers/current')
      if (customerRes.ok) {
        const customerData = await customerRes.json()
        if (customerData.customer) {
          setCustomer(customerData.customer)
          setProfileForm({
            name: customerData.customer.name || '',
            phone: customerData.customer.phone || '',
            address: customerData.customer.address || ''
          })
          
          // Check if profile is incomplete
          if (!customerData.customer.phone || !customerData.customer.address) {
            setShowProfile(true)
          }
        }
      }

      // Fetch nearby vendors
      const vendorRes = await fetch(`/api/vendor/nearby?lat=${loc.lat}&lng=${loc.lng}&radius=10`)
      if (vendorRes.ok) {
        const vendorData = await vendorRes.json()
        setVendors(vendorData.vendors || [])
      }

      // Fetch nearby products
      const productRes = await fetch(`/api/products/nearby?lat=${loc.lat}&lng=${loc.lng}&radius=10`)
      if (productRes.ok) {
        const productData = await productRes.json()
        setProducts(productData.products || [])
      }

    } catch (error) {
      console.error('Error fetching data:', error)
    } finally {
      setLoading(false)
    }
  }

  const saveProfile = async (e) => {
    e.preventDefault()
    setSaving(true)

    try {
      const res = await fetch('/api/customers/current', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: profileForm.name,
          phone: profileForm.phone,
          address: profileForm.address,
          location: location ? {
            type: 'Point',
            coordinates: [location.lng, location.lat]
          } : undefined
        })
      })

      if (res.ok) {
        const data = await res.json()
        setCustomer(data.customer)
        setShowProfile(false)
      } else {
        alert('Failed to save profile')
      }
    } catch (error) {
      console.error('Error saving profile:', error)
      alert('Failed to save profile')
    } finally {
      setSaving(false)
    }
  }

  if (!isLoaded || loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-green-600 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="mt-4 text-gray-600">Loading your shop assistant...</p>
        </div>
      </div>
    )
  }

  if (!isSignedIn) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-gray-800">Please Sign In</h2>
          <p className="text-gray-600 mt-2">Sign in to start shopping</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      {/* Header */}
      <header className="bg-white border-b px-4 py-3 flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-800">🛒 Local Shop</h1>
          <p className="text-sm text-gray-500">
            {products.length} products from {vendors.length} shops nearby
          </p>
        </div>
        <button
          onClick={() => setShowProfile(true)}
          className="flex items-center gap-2 bg-gray-100 hover:bg-gray-200 px-3 py-2 rounded-full transition-all"
        >
          <span className="text-lg">👤</span>
          <span className="text-sm font-medium hidden sm:inline">
            {customer?.name || 'Profile'}
          </span>
        </button>
      </header>

      {/* Profile Modal */}
      {showProfile && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl">
            <div className="bg-green-600 text-white p-4 rounded-t-2xl flex items-center justify-between">
              <h3 className="text-xl font-bold">👤 Your Profile</h3>
              <button
                onClick={() => setShowProfile(false)}
                className="text-white/80 hover:text-white text-2xl"
              >
                ×
              </button>
            </div>

            <form onSubmit={saveProfile} className="p-4 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  value={profileForm.name}
                  onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
                  placeholder="Your name"
                  className="w-full border rounded-lg px-3 py-2 focus:outline-none focus:border-green-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Phone Number <span className="text-red-500">*</span>
                </label>
                <input
                  type="tel"
                  value={profileForm.phone}
                  onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
                  placeholder="10-digit mobile number"
                  pattern="[0-9]{10}"
                  required
                  className="w-full border rounded-lg px-3 py-2 focus:outline-none focus:border-green-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Delivery Address <span className="text-red-500">*</span>
                </label>
                <textarea
                  value={profileForm.address}
                  onChange={(e) => setProfileForm({ ...profileForm, address: e.target.value })}
                  placeholder="Full address with landmark, city, pincode"
                  rows={3}
                  required
                  className="w-full border rounded-lg px-3 py-2 focus:outline-none focus:border-green-500"
                />
              </div>

              {location && (
                <p className="text-xs text-gray-500">
                  📍 Location detected: {location.lat.toFixed(4)}, {location.lng.toFixed(4)}
                </p>
              )}

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowProfile(false)}
                  className="flex-1 border border-gray-300 text-gray-700 py-3 rounded-full font-medium hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving || !profileForm.phone || !profileForm.address}
                  className="flex-1 bg-green-600 text-white py-3 rounded-full font-semibold hover:bg-green-700 disabled:bg-gray-300 transition-all"
                >
                  {saving ? 'Saving...' : 'Save Profile'}
                </button>
              </div>
            </form>

            {(!customer?.phone || !customer?.address) && (
              <div className="px-4 pb-4">
                <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3 text-sm text-yellow-800">
                  ⚠️ Please add your phone and address to place orders
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Chat Interface */}
      <div className="flex-1 overflow-hidden">
        <ChatInterface 
          vendors={vendors} 
          products={products} 
          customer={customer}
          onProfileClick={() => setShowProfile(true)}
        />
      </div>
    </div>
  )
}