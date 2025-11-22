'use client'

import { useState, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import dynamic from 'next/dynamic'

const LocationMap = dynamic(() => import('@/components/LocationMap'), {
  ssr: false,
  loading: () => <div className="w-full h-96 bg-gray-200 rounded-lg flex items-center justify-center">Loading map...</div>
})

export default function OnboardingPage() {
  const router = useRouter()
  const [step, setStep] = useState(1)
  const [role, setRole] = useState('')
  const [shopName, setShopName] = useState('')
  const [address, setAddress] = useState({
    street: '',
    city: '',
    state: '',
    zipCode: '',
    fullAddress: '',
  })
  const [location, setLocation] = useState({ lat: null, lng: null })
  const [loading, setLoading] = useState(false)

  const handleLocationSelect = useCallback((lat, lng) => {
    setLocation({ lat, lng })
  }, [])

  const handleRoleSelect = (selectedRole) => {
    setRole(selectedRole)
    setStep(2)
  }

  const handleAddressSubmit = async (e) => {
    e.preventDefault()
    
    if (!location.lat || !location.lng) {
      alert('Please select a location on the map')
      return
    }

    if (!address.fullAddress) {
      alert('Please enter a full address')
      return
    }

    // Validate shop name for vendors
    if (role === 'vendor' && !shopName.trim()) {
      alert('Please enter a shop name')
      return
    }

    setLoading(true)

    try {
      const payload = {
        role,
        address,
        latitude: parseFloat(location.lat),
        longitude: parseFloat(location.lng),
      }

      // Add shopName only for vendors
      if (role === 'vendor') {
        payload.shopName = shopName
      }

      console.log('Sending data to API:', payload)

      const response = await fetch('/api/user/create', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      })

      console.log('Response status:', response.status)
      
      const data = await response.json()
      console.log('Response data:', data)

      if (!response.ok) {
        throw new Error(data.details || data.error || 'Failed to save user data')
      }

      console.log('User saved successfully, redirecting...')

      // Redirect based on role
      if (role === 'customer') {
        router.push('/customer')
      } else {
        router.push('/vendor')
      }
    } catch (error) {
      console.error('Error saving user:', error)
      alert('Failed to save user data: ' + error.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-3xl mx-auto">
        <div className="bg-white rounded-lg shadow-lg p-8">
          <h1 className="text-3xl font-bold text-center mb-8">Welcome! Let's get you set up</h1>

          {step === 1 && (
            <div className="space-y-6">
              <h2 className="text-xl font-semibold text-center mb-6">Are you a Customer or Vendor?</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <button
                  onClick={() => handleRoleSelect('customer')}
                  className="p-8 border-2 border-gray-300 rounded-lg hover:border-blue-500 hover:bg-blue-50 transition-all"
                >
                  <div className="text-4xl mb-4">🛒</div>
                  <h3 className="text-xl font-semibold mb-2">Customer</h3>
                  <p className="text-gray-600">I want to order products</p>
                </button>
                <button
                  onClick={() => handleRoleSelect('vendor')}
                  className="p-8 border-2 border-gray-300 rounded-lg hover:border-green-500 hover:bg-green-50 transition-all"
                >
                  <div className="text-4xl mb-4">🏪</div>
                  <h3 className="text-xl font-semibold mb-2">Vendor</h3>
                  <p className="text-gray-600">I want to sell products</p>
                </button>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-6">
              <h2 className="text-xl font-semibold mb-4">
                {role === 'customer' ? 'Enter Your Home Address' : 'Enter Your Shop Details'}
              </h2>
              
              <form onSubmit={handleAddressSubmit} className="space-y-4">
                {/* Shop Name Field - Only for Vendors */}
                {role === 'vendor' && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Shop Name <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={shopName}
                      onChange={(e) => setShopName(e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="Enter your shop name"
                      required
                    />
                  </div>
                )}

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Full Address <span className="text-red-500">*</span>
                  </label>
                  <textarea
                    value={address.fullAddress}
                    onChange={(e) => setAddress({ ...address, fullAddress: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    rows="3"
                    placeholder={role === 'vendor' ? 'Enter your shop address' : 'Enter your home address'}
                    required
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Street
                    </label>
                    <input
                      type="text"
                      value={address.street}
                      onChange={(e) => setAddress({ ...address, street: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      City
                    </label>
                    <input
                      type="text"
                      value={address.city}
                      onChange={(e) => setAddress({ ...address, city: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      State
                    </label>
                    <input
                      type="text"
                      value={address.state}
                      onChange={(e) => setAddress({ ...address, state: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      ZIP Code
                    </label>
                    <input
                      type="text"
                      value={address.zipCode}
                      onChange={(e) => setAddress({ ...address, zipCode: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Select Location on Map (Click to place marker) <span className="text-red-500">*</span>
                  </label>
                  <LocationMap onLocationSelect={handleLocationSelect} />
                  {location.lat && location.lng && (
                    <p className="text-sm text-green-600 mt-2 font-medium">
                      ✓ Location selected: {location.lat.toFixed(6)}, {location.lng.toFixed(6)}
                    </p>
                  )}
                </div>

                <div className="flex gap-4 pt-4">
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="flex-1 px-6 py-3 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50"
                    disabled={loading}
                  >
                    Back
                  </button>
                  <button
                    type="submit"
                    className="flex-1 px-6 py-3 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:bg-gray-400"
                    disabled={loading}
                  >
                    {loading ? 'Saving...' : 'Complete Setup'}
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}