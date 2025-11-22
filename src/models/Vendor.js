// FILE: src/models/Vendor.js
import mongoose from 'mongoose'

const VendorSchema = new mongoose.Schema({
  clerkId: { type: String, required: true, unique: true },
  email: { type: String, required: true },
  name: { type: String },
  phone: { type: String },
  shopName: { type: String, required: true },
  
  address: { type: String },
  shopAddress: {
    fullAddress: String,
    city: String,
    state: String,
    pincode: String
  },
  
  location: {
    type: { type: String, enum: ['Point'], default: 'Point' },
    coordinates: { type: [Number], default: [0, 0] }
  },

  // Business info
  businessType: { type: String, default: 'retail' },
  categories: [String],
  description: String,
  
  // Operating hours
  operatingHours: {
    open: { type: String, default: '09:00' },
    close: { type: String, default: '21:00' },
    days: { type: [String], default: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] }
  },

  // Products reference
  products: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Product' }],
  
  // Orders reference
  orders: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Order' }],
  
  // Notification flag for new orders
  newOrderNotification: { type: Boolean, default: false },
  
  // Stats
  stats: {
    totalOrders: { type: Number, default: 0 },
    totalRevenue: { type: Number, default: 0 },
    avgRating: { type: Number, default: 0 },
    totalRatings: { type: Number, default: 0 }
  },

  // Settings
  settings: {
    acceptsOnlineOrders: { type: Boolean, default: true },
    minOrderAmount: { type: Number, default: 0 },
    deliveryRadius: { type: Number, default: 5 },
    autoAcceptOrders: { type: Boolean, default: false }
  },

  isActive: { type: Boolean, default: true },
  isVerified: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
}, { timestamps: true })

// Geospatial index
VendorSchema.index({ location: '2dsphere' })

export default mongoose.models.Vendor || mongoose.model('Vendor', VendorSchema)