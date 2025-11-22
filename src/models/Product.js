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
  quantity: {
    type: Number,
    required: true,
    min: 0,
  },
  unit: {
    type: String,
    required: true,
    enum: ['kg', 'g', 'lbs', 'oz', 'pieces', 'dozen', 'liters', 'ml'],
  },
  basePrice: {
    type: Number,
    required: true,
    min: 0,
  },
  sellingPrice: {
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
  isAvailable: {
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
})

ProductSchema.index({ name: 'text', description: 'text' })
ProductSchema.index({ vendor: 1, isAvailable: 1 })

export default mongoose.models.Product || mongoose.model('Product', ProductSchema)