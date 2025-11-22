import mongoose from 'mongoose'

// Vendor Schema - stores vendor-specific data
const VendorSchema = new mongoose.Schema({
  clerkId: {
    type: String,
    required: true,
    unique: true,
    index: true,
  },
  email: {
    type: String,
    required: true,
  },
  shopName: {
    type: String,
    required: true,
  },
  shopAddress: {
    street: String,
    city: String,
    state: String,
    zipCode: String,
    fullAddress: {
      type: String,
      required: true,
    },
  },
  location: {
    type: {
      type: String,
      enum: ['Point'],
      default: 'Point',
      required: true,
    },
    coordinates: {
      type: [Number], // [longitude, latitude]
      required: true,
    },
  },
  phone: String,
  description: String,
  category: String,
  products: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Product',
  }],
  orders: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Order',
  }],
  rating: {
    type: Number,
    default: 0,
    min: 0,
    max: 5,
  },
  totalReviews: {
    type: Number,
    default: 0,
  },
  isActive: {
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

// Create geospatial index for location-based queries
VendorSchema.index({ location: '2dsphere' })
VendorSchema.index({ shopName: 'text', description: 'text' })

export default mongoose.models.Vendor || mongoose.model('Vendor', VendorSchema)