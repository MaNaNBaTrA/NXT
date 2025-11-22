'use client'

import { Package, MapPin, Calendar, TrendingDown, ShoppingCart } from 'lucide-react'

export default function ProductCard({ product }) {
  const discount = ((1 - product.price / product.basePrice) * 100).toFixed(0)
  const daysToExpiry = Math.ceil((new Date(product.expiryDate) - new Date()) / (1000 * 60 * 60 * 24))
  const isNearExpiry = daysToExpiry <= 7

  return (
    <div className="bg-white border rounded-xl p-4 hover:shadow-md transition-shadow">
      <div className="flex justify-between items-start mb-2">
        <div className="flex-1">
          <h3 className="font-semibold text-gray-800">{product.name}</h3>
          <p className="text-sm text-gray-600 flex items-center gap-1 mt-1">
            <MapPin className="w-3 h-3" />
            {product.shopName} ({product.distance}km away)
          </p>
        </div>
        {discount > 0 && (
          <span className="bg-red-100 text-red-600 text-xs font-bold px-2 py-1 rounded">
            {discount}% OFF
          </span>
        )}
      </div>

      <div className="flex items-center justify-between mt-3">
        <div>
          <p className="text-2xl font-bold text-green-600">₹{product.price}</p>
          {product.basePrice > product.price && (
            <p className="text-sm text-gray-400 line-through">₹{product.basePrice}</p>
          )}
        </div>
        <div className="text-right">
          <p className="text-sm text-gray-600">
            {product.quantity} {product.unit} available
          </p>
          {isNearExpiry && (
            <p className="text-xs text-orange-600 flex items-center gap-1 mt-1">
              <Calendar className="w-3 h-3" />
              Expires in {daysToExpiry} days
            </p>
          )}
        </div>
      </div>

      <button className="w-full mt-3 bg-green-600 text-white py-2 rounded-lg hover:bg-green-700 transition-colors flex items-center justify-center gap-2">
        <ShoppingCart className="w-4 h-4" />
        Add to Cart
      </button>
    </div>
  )
}