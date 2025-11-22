// FILE: src/models/Product.js
import mongoose from 'mongoose'

const ProductSchema = new mongoose.Schema({
  vendor: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Vendor',
    required: true,
    index: true,
  },
  name: {
    type: String,
    required: true,
    trim: true,
  },
  imageUrl: {
    type: String,
    required: true,
  },
  
  // Total quantity available in stock
  totalQuantity: {
    type: Number,
    required: true,
    min: 0,
  },
  totalUnit: {
    type: String,
    required: true,
    enum: ['kg', 'g', 'lbs', 'oz', 'pieces', 'dozen', 'liters', 'ml', 'packets', 'bottles'],
  },
  
  // Price is per this quantity
  pricePerQuantity: {
    type: Number,
    required: true,
    min: 0.01,
    default: 1, // e.g., 1 kg, 100g, 1 piece
  },
  pricePerUnit: {
    type: String,
    required: true,
    enum: ['kg', 'g', 'lbs', 'oz', 'pieces', 'dozen', 'liters', 'ml', 'packets', 'bottles'],
  },
  
  // Actual prices in Rupees
  basePricePerUnit: {
    type: Number,
    required: true,
    min: 0,
  },
  sellingPricePerUnit: {
    type: Number,
    required: true,
    min: 0,
  },
  
  usedBy: {
    type: Date,
    required: true,
  },
  category: {
    type: String,
    default: 'General',
  },
  description: {
    type: String,
  },
  inStock: {
    type: Boolean,
    default: true,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
  updatedAt: {
    type: Date,
    default: Date.now,
  },
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
})

// Virtual field to calculate total value
ProductSchema.virtual('totalValue').get(function() {
  return this.sellingPricePerUnit * (this.totalQuantity / this.pricePerQuantity)
})

// Virtual field to calculate profit margin
ProductSchema.virtual('profitMargin').get(function() {
  return ((this.sellingPricePerUnit - this.basePricePerUnit) / this.basePricePerUnit * 100).toFixed(2)
})

ProductSchema.index({ name: 'text', description: 'text' })
ProductSchema.index({ vendor: 1, inStock: 1 })

export default mongoose.models.Product || mongoose.model('Product', ProductSchema)