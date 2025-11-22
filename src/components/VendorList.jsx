'use client'

import { Store, MapPin, Star, Package } from 'lucide-react'

export default function VendorList({ vendors = [] }) {
  // Format distance with proper null checks
  const formatDistance = (distance) => {
    if (!distance || isNaN(distance)) return 'N/A'
    if (distance < 1) {
      return `${Math.round(distance * 1000)}m`
    }
    return `${distance.toFixed(1)} km`
  }

  // Format rating with proper null checks
  const formatRating = (rating) => {
    if (!rating || isNaN(rating)) return 0
    return Number(rating).toFixed(1)
  }

  if (!vendors || vendors.length === 0) {
    return (
      <div className="bg-white rounded-xl shadow-lg p-6">
        <h2 className="text-xl font-bold mb-4 flex items-center gap-2">
          <Store className="w-5 h-5 text-green-600" />
          Nearby Shops
        </h2>
        <div className="text-center py-8">
          <Store className="w-16 h-16 text-gray-300 mx-auto mb-4" />
          <p className="text-gray-500">No vendors found nearby</p>
          <p className="text-sm text-gray-400 mt-2">
            Try adjusting your location or search radius
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="bg-white rounded-xl shadow-lg p-6">
      <h2 className="text-xl font-bold mb-4 flex items-center gap-2">
        <Store className="w-5 h-5 text-green-600" />
        Nearby Shops
      </h2>
      
      <div className="space-y-4 max-h-[600px] overflow-y-auto">
        {vendors.map((vendor) => {
          const productCount = vendor.products?.length || 0
          const distance = formatDistance(vendor.distance)
          const rating = formatRating(vendor.rating)
          
          return (
            <div
              key={vendor._id}
              className="border border-gray-200 rounded-lg p-4 hover:shadow-md transition-shadow cursor-pointer"
            >
              <div className="flex justify-between items-start mb-2">
                <h3 className="font-semibold text-gray-800 flex-1">
                  {vendor.shopName || 'Unknown Shop'}
                </h3>
                <div className="flex items-center gap-1 text-sm">
                  <Star className="w-4 h-4 text-yellow-500 fill-yellow-500" />
                  <span className="font-medium">{rating}</span>
                </div>
              </div>
              
              <div className="space-y-1 text-sm text-gray-600">
                <div className="flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-gray-400" />
                  <span>{distance} away</span>
                </div>
                
                <div className="flex items-center gap-2">
                  <Package className="w-4 h-4 text-gray-400" />
                  <span>{productCount} products</span>
                </div>
                
                {vendor.address && (
                  <p className="text-xs text-gray-500 mt-2 line-clamp-2">
                    {vendor.address}
                  </p>
                )}
              </div>
              
              {/* Product categories preview */}
              {vendor.products && vendor.products.length > 0 && (
                <div className="mt-3 pt-3 border-t border-gray-100">
                  <div className="flex flex-wrap gap-1">
                    {Array.from(
                      new Set(
                        vendor.products
                          .map(p => p.category)
                          .filter(Boolean)
                          .slice(0, 3)
                      )
                    ).map((category, idx) => (
                      <span
                        key={idx}
                        className="text-xs bg-green-50 text-green-700 px-2 py-1 rounded-full"
                      >
                        {category}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}