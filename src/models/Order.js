// FILE: src/models/Order.js
import mongoose from 'mongoose'

const OrderSchema = new mongoose.Schema({
  customerId: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'Customer', 
    required: true 
  },
  vendorId: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'Vendor', 
    required: true 
  },
  items: [{
    productId: String,
    productName: String,
    quantity: Number,
    unit: String,
    originalPrice: Number,
    negotiatedPrice: Number,
    totalPrice: Number
  }],
  totalAmount: { type: Number, required: true },
  totalSavings: { type: Number, default: 0 },
  status: { 
    type: String, 
    enum: ['pending', 'confirmed', 'preparing', 'ready', 'delivered', 'cancelled'], 
    default: 'pending' 
  },
  orderType: { type: String, default: 'chat_negotiated' },
  deliveryAddress: String,
  customerPhone: String,
  customerName: String,
  customerNote: String,
  statusHistory: [{
    status: String,
    timestamp: { type: Date, default: Date.now },
    note: String
  }]
}, { 
  timestamps: true 
})

// Prevent model recompilation error in Next.js
export default mongoose.models.Order || mongoose.model('Order', OrderSchema)