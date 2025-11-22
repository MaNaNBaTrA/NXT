// FILE: src/models/Customer.js
import mongoose from 'mongoose'

const CustomerSchema = new mongoose.Schema({
  clerkId: { type: String, required: true, unique: true },
  email: { type: String, required: true },
  name: { type: String },
  phone: { type: String },
  address: { type: String },
  
  location: {
    type: { type: String, enum: ['Point'], default: 'Point' },
    coordinates: { type: [Number], default: [0, 0] }
  },
  
  shopAddress: {
    fullAddress: String,
    city: String,
    state: String,
    pincode: String
  },

  // Chat history
  chatHistory: [{
    role: { type: String, enum: ['user', 'assistant'], required: true },
    content: { type: String, required: true },
    timestamp: { type: Date, default: Date.now }
  }],

  // Current shopping cart
  currentCart: {
    items: [{
      productId: String,
      productName: String,
      vendorId: String,
      vendorName: String,
      quantity: Number,
      unit: String,
      originalPrice: Number,
      negotiatedPrice: Number,
      totalPrice: Number,
      discount: String
    }],
    vendorId: String,
    totalAmount: { type: Number, default: 0 },
    totalSavings: { type: Number, default: 0 }
  },

  // Order references
  orders: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Order' }],

  // Preferences
  preferences: {
    preferredCategories: [String],
    maxDistance: { type: Number, default: 10 },
    notifications: { type: Boolean, default: true }
  },

  isActive: { type: Boolean, default: true },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
}, { timestamps: true })

// Geospatial index
CustomerSchema.index({ location: '2dsphere' })

export default mongoose.models.Customer || mongoose.model('Customer', CustomerSchema)