'use client'

import { useState } from 'react'
import { useUser } from '@clerk/nextjs'
import { useRouter } from 'next/navigation'
import DatePicker from 'react-datepicker'
import "react-datepicker/dist/react-datepicker.css"

export default function AddItemPage() {
  const { user } = useUser()
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [errors, setErrors] = useState({})
  const [imagePreview, setImagePreview] = useState(null)
  const [formData, setFormData] = useState({
    name: '',
    imageUrl: '',
    totalQuantity: '',
    totalUnit: 'kg',
    pricePerQuantity: '1',
    pricePerUnit: 'kg',
    basePricePerUnit: '',
    sellingPricePerUnit: '',
    usedBy: new Date(),
    category: '',
    description: '',
  })

  const unitOptions = [
    { value: 'kg', label: 'Kilograms (kg)' },
    { value: 'g', label: 'Grams (g)' },
    { value: 'lbs', label: 'Pounds (lbs)' },
    { value: 'oz', label: 'Ounces (oz)' },
    { value: 'pieces', label: 'Pieces' },
    { value: 'dozen', label: 'Dozen' },
    { value: 'liters', label: 'Liters (L)' },
    { value: 'ml', label: 'Milliliters (ml)' },
    { value: 'packets', label: 'Packets' },
    { value: 'bottles', label: 'Bottles' },
  ]

  const handleChange = (e) => {
    const { name, value } = e.target
    setFormData(prev => ({ ...prev, [name]: value }))
    if (errors[name]) {
      setErrors(prev => ({ ...prev, [name]: '' }))
    }
  }

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return

    if (!file.type.startsWith('image/')) {
      setErrors(prev => ({ ...prev, image: 'Please select a valid image file' }))
      return
    }

    if (file.size > 5 * 1024 * 1024) {
      setErrors(prev => ({ ...prev, image: 'Image size must be less than 5MB' }))
      return
    }

    setErrors(prev => ({ ...prev, image: '' }))

    const reader = new FileReader()
    reader.onloadend = () => {
      setImagePreview(reader.result)
    }
    reader.readAsDataURL(file)

    const formDataUpload = new FormData()
    formDataUpload.append('file', file)
    formDataUpload.append('upload_preset', process.env.NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET)

    try {
      const response = await fetch(
        `https://api.cloudinary.com/v1_1/${process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME}/image/upload`,
        {
          method: 'POST',
          body: formDataUpload,
        }
      )

      const data = await response.json()
      
      if (data.secure_url) {
        setFormData(prev => ({ ...prev, imageUrl: data.secure_url }))
      } else {
        setErrors(prev => ({ ...prev, image: 'Failed to upload image. Please try again.' }))
        setImagePreview(null)
      }
    } catch (error) {
      console.error('Error uploading image:', error)
      setErrors(prev => ({ ...prev, image: 'Failed to upload image. Please try again.' }))
      setImagePreview(null)
    }
  }

  const calculatePriceDisplay = () => {
    const { pricePerQuantity, pricePerUnit, sellingPricePerUnit } = formData
    if (!pricePerQuantity || !sellingPricePerUnit) return ''
    return `₹${sellingPricePerUnit} per ${pricePerQuantity}${pricePerUnit}`
  }

  const calculateTotalValue = () => {
    const { totalQuantity, pricePerQuantity, sellingPricePerUnit } = formData
    if (!totalQuantity || !pricePerQuantity || !sellingPricePerUnit) return 0
    return ((parseFloat(totalQuantity) / parseFloat(pricePerQuantity)) * parseFloat(sellingPricePerUnit)).toFixed(2)
  }

  const validateForm = () => {
    const newErrors = {}

    if (!formData.name.trim()) newErrors.name = 'Product name is required'
    if (!formData.imageUrl) newErrors.image = 'Product image is required'
    if (!formData.totalQuantity || parseFloat(formData.totalQuantity) <= 0) {
      newErrors.totalQuantity = 'Please enter valid total quantity'
    }
    if (!formData.pricePerQuantity || parseFloat(formData.pricePerQuantity) <= 0) {
      newErrors.pricePerQuantity = 'Please enter valid price quantity'
    }
    if (!formData.basePricePerUnit || parseFloat(formData.basePricePerUnit) <= 0) {
      newErrors.basePricePerUnit = 'Please enter valid base price'
    }
    if (!formData.sellingPricePerUnit || parseFloat(formData.sellingPricePerUnit) <= 0) {
      newErrors.sellingPricePerUnit = 'Please enter valid selling price'
    }
    if (parseFloat(formData.sellingPricePerUnit) < parseFloat(formData.basePricePerUnit)) {
      newErrors.sellingPricePerUnit = 'Selling price must be ≥ base price'
    }
    if (!formData.usedBy) newErrors.usedBy = 'Please select a best before date'

    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    
    if (!validateForm()) return

    setLoading(true)
    try {
      const response = await fetch('/api/vendor/products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...formData,
          clerkId: user?.id,
        }),
      })

      const data = await response.json()

      if (!response.ok) {
        setErrors({ submit: data.error || 'Failed to add product' })
        return
      }

      router.push('/vendor/stock')
    } catch (error) {
      console.error('Error adding product:', error)
      setErrors({ submit: 'An error occurred. Please try again.' })
    } finally {
      setLoading(false)
    }
  }

  const removeImage = () => {
    setImagePreview(null)
    setFormData(prev => ({ ...prev, imageUrl: '' }))
    setErrors(prev => ({ ...prev, image: '' }))
  }

  const profitAmount = formData.basePricePerUnit && formData.sellingPricePerUnit
    ? (parseFloat(formData.sellingPricePerUnit) - parseFloat(formData.basePricePerUnit)).toFixed(2)
    : 0

  const profitPercentage = formData.basePricePerUnit && formData.sellingPricePerUnit && profitAmount > 0
    ? ((profitAmount / parseFloat(formData.basePricePerUnit)) * 100).toFixed(1)
    : 0

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-50 via-blue-50 to-purple-50 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl mx-auto">
        <div className="bg-white rounded-2xl shadow-xl p-8 md:p-10">
          <div className="flex items-center justify-between mb-8">
            <div>
              <h1 className="text-4xl font-bold text-gray-800 mb-2">Add New Product</h1>
              <p className="text-gray-600">Fill in the details to add inventory</p>
            </div>
            <button
              onClick={() => router.push('/vendor')}
              className="flex items-center gap-2 px-4 py-2 text-gray-600 hover:text-gray-800 hover:bg-gray-100 rounded-lg transition-all"
            >
              <span>←</span> Back
            </button>
          </div>

          {errors.submit && (
            <div className="mb-6 p-4 bg-red-50 border-l-4 border-red-500 rounded-lg">
              <span className="text-red-800 text-sm font-medium">{errors.submit}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-8">
            {/* Image Upload */}
            <div className="bg-gradient-to-r from-blue-50 to-indigo-50 p-6 rounded-xl border-2 border-dashed border-blue-200">
              <label className="block text-lg font-semibold text-gray-800 mb-4">
                Product Image *
              </label>
              
              {!imagePreview ? (
                <div className="flex flex-col items-center justify-center py-8">
                  <div className="w-24 h-24 bg-blue-100 rounded-full flex items-center justify-center mb-4">
                    <svg className="w-12 h-12 text-blue-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                    </svg>
                  </div>
                  <label className="cursor-pointer">
                    <span className="px-6 py-3 bg-blue-500 text-white rounded-lg font-semibold hover:bg-blue-600 transition-colors inline-block">
                      Choose Image
                    </span>
                    <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
                  </label>
                  <p className="text-sm text-gray-500 mt-2">PNG, JPG, GIF up to 5MB</p>
                </div>
              ) : (
                <div className="relative">
                  <img src={imagePreview} alt="Preview" className="w-full h-64 object-cover rounded-lg" />
                  <button
                    type="button"
                    onClick={removeImage}
                    className="absolute top-2 right-2 p-2 bg-red-500 text-white rounded-full hover:bg-red-600 shadow-lg"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>
              )}
              
              {errors.image && <p className="mt-3 text-sm text-red-600 font-medium">{errors.image}</p>}
            </div>

            {/* Product Name */}
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">Product Name *</label>
              <input
                type="text"
                name="name"
                value={formData.name}
                onChange={handleChange}
                placeholder="e.g., Fresh Organic Apples"
                className={`w-full px-4 py-3 border-2 rounded-lg focus:ring-2 focus:ring-blue-500 ${
                  errors.name ? 'border-red-500 bg-red-50' : 'border-gray-300'
                }`}
              />
              {errors.name && <p className="mt-2 text-sm text-red-600">⚠ {errors.name}</p>}
            </div>

            {/* Total Stock Available */}
            <div className="bg-yellow-50 p-6 rounded-xl border-2 border-yellow-200">
              <h3 className="text-lg font-bold text-gray-800 mb-4">📦 Total Stock Available</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">Total Quantity *</label>
                  <input
                    type="number"
                    name="totalQuantity"
                    value={formData.totalQuantity}
                    onChange={handleChange}
                    placeholder="e.g., 10"
                    min="0"
                    step="0.01"
                    className={`w-full px-4 py-3 border-2 rounded-lg ${
                      errors.totalQuantity ? 'border-red-500 bg-red-50' : 'border-gray-300'
                    }`}
                  />
                  {errors.totalQuantity && <p className="mt-2 text-sm text-red-600">⚠ {errors.totalQuantity}</p>}
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">Unit *</label>
                  <select
                    name="totalUnit"
                    value={formData.totalUnit}
                    onChange={handleChange}
                    className="w-full px-4 py-3 border-2 border-gray-300 rounded-lg"
                  >
                    {unitOptions.map(opt => (
                      <option key={opt.value} value={opt.value}>{opt.label}</option>
                    ))}
                  </select>
                </div>
              </div>
              {formData.totalQuantity && (
                <p className="mt-3 text-sm font-medium text-gray-700">
                  You have: <span className="text-green-600 font-bold">{formData.totalQuantity} {formData.totalUnit}</span> in stock
                </p>
              )}
            </div>

            {/* Pricing Configuration */}
            <div className="bg-blue-50 p-6 rounded-xl border-2 border-blue-200">
              <h3 className="text-lg font-bold text-gray-800 mb-4">💰 Price Per Unit</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">Price Per Quantity *</label>
                  <input
                    type="number"
                    name="pricePerQuantity"
                    value={formData.pricePerQuantity}
                    onChange={handleChange}
                    placeholder="e.g., 100"
                    min="0.01"
                    step="0.01"
                    className={`w-full px-4 py-3 border-2 rounded-lg ${
                      errors.pricePerQuantity ? 'border-red-500 bg-red-50' : 'border-gray-300'
                    }`}
                  />
                  {errors.pricePerQuantity && <p className="mt-2 text-sm text-red-600">⚠ {errors.pricePerQuantity}</p>}
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">Price Unit *</label>
                  <select
                    name="pricePerUnit"
                    value={formData.pricePerUnit}
                    onChange={handleChange}
                    className="w-full px-4 py-3 border-2 border-gray-300 rounded-lg"
                  >
                    {unitOptions.map(opt => (
                      <option key={opt.value} value={opt.value}>{opt.label}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">Base Price (₹) *</label>
                  <div className="relative">
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500 font-semibold">₹</span>
                    <input
                      type="number"
                      name="basePricePerUnit"
                      value={formData.basePricePerUnit}
                      onChange={handleChange}
                      placeholder="0.00"
                      min="0"
                      step="0.01"
                      className={`w-full pl-8 pr-4 py-3 border-2 rounded-lg ${
                        errors.basePricePerUnit ? 'border-red-500 bg-red-50' : 'border-gray-300'
                      }`}
                    />
                  </div>
                  {errors.basePricePerUnit && <p className="mt-2 text-sm text-red-600">⚠ {errors.basePricePerUnit}</p>}
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">Selling Price (₹) *</label>
                  <div className="relative">
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500 font-semibold">₹</span>
                    <input
                      type="number"
                      name="sellingPricePerUnit"
                      value={formData.sellingPricePerUnit}
                      onChange={handleChange}
                      placeholder="0.00"
                      min="0"
                      step="0.01"
                      className={`w-full pl-8 pr-4 py-3 border-2 rounded-lg ${
                        errors.sellingPricePerUnit ? 'border-red-500 bg-red-50' : 'border-gray-300'
                      }`}
                    />
                  </div>
                  {errors.sellingPricePerUnit && <p className="mt-2 text-sm text-red-600">⚠ {errors.sellingPricePerUnit}</p>}
                </div>
              </div>

              {calculatePriceDisplay() && (
                <div className="mt-6 p-4 bg-white rounded-lg border-2 border-blue-300">
                  <p className="text-sm text-gray-600 mb-2">Customer will see:</p>
                  <p className="text-2xl font-bold text-blue-600">{calculatePriceDisplay()}</p>
                  <p className="text-sm text-gray-600 mt-2">
                    Total stock value: <span className="font-bold text-green-600">₹{calculateTotalValue()}</span>
                  </p>
                  {profitAmount > 0 && (
                    <p className="text-sm text-green-600 font-medium mt-1">
                      Profit per unit: ₹{profitAmount} ({profitPercentage}%)
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* Best Before Date */}
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">Best Before Date *</label>
              <DatePicker
                selected={formData.usedBy}
                onChange={(date) => {
                  setFormData(prev => ({ ...prev, usedBy: date }))
                  if (errors.usedBy) setErrors(prev => ({ ...prev, usedBy: '' }))
                }}
                minDate={new Date()}
                dateFormat="MMMM d, yyyy"
                className={`w-full px-4 py-3 border-2 rounded-lg ${
                  errors.usedBy ? 'border-red-500 bg-red-50' : 'border-gray-300'
                }`}
              />
              {errors.usedBy && <p className="mt-2 text-sm text-red-600">⚠ {errors.usedBy}</p>}
            </div>

            {/* Category */}
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">Category</label>
              <input
                type="text"
                name="category"
                value={formData.category}
                onChange={handleChange}
                placeholder="e.g., Fruits, Vegetables, Dairy"
                className="w-full px-4 py-3 border-2 border-gray-300 rounded-lg"
              />
            </div>

            {/* Description */}
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">Description</label>
              <textarea
                name="description"
                value={formData.description}
                onChange={handleChange}
                rows="4"
                placeholder="Enter product description..."
                className="w-full px-4 py-3 border-2 border-gray-300 rounded-lg resize-none"
              />
            </div>

            {/* Submit Buttons */}
            <div className="flex flex-col sm:flex-row gap-4 pt-6 border-t-2">
              <button
                type="submit"
                disabled={loading}
                className="flex-1 bg-gradient-to-r from-green-500 to-emerald-600 text-white py-4 rounded-xl font-bold hover:from-green-600 hover:to-emerald-700 disabled:opacity-50 shadow-lg"
              >
                {loading ? 'Adding...' : '✓ Add Product'}
              </button>
              <button
                type="button"
                onClick={() => router.push('/vendor')}
                disabled={loading}
                className="px-8 py-4 border-2 border-gray-300 rounded-xl font-bold hover:bg-gray-50"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  )
}