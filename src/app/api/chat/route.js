// FILE: src/app/api/chat/route.js
import { NextResponse } from 'next/server'
import { auth } from '@clerk/nextjs/server'
import connectDB from '@/lib/mongodb'
import Customer from '@/models/Customer'
import Vendor from '@/models/Vendor'
import Order from '@/models/Order'

export async function POST(request) {
  console.log('🎯 POST /api/chat called')
  
  try {
    const { userId } = await auth()
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    await connectDB()
    const body = await request.json()
    const { userMessage, vendors, products, action, orderDetails, cartItems } = body

    console.log('📦 Request:', { action, hasMessage: !!userMessage, hasOrderDetails: !!orderDetails, hasCart: !!cartItems })

    // HANDLE ORDER PLACEMENT
    if (action === 'place_order' && orderDetails) {
      return await handleOrderPlacement(userId, orderDetails)
    }

    // HANDLE GET CART SUMMARY
    if (action === 'get_cart_summary' && cartItems) {
      return await getCartSummary(cartItems, products, vendors)
    }

    // HANDLE CHAT MESSAGE
    if (!userMessage?.trim()) {
      return NextResponse.json({ error: 'Message is required' }, { status: 400 })
    }

    const customer = await Customer.findOne({ clerkId: userId })
    if (!customer) {
      return NextResponse.json({ error: 'Customer not found' }, { status: 404 })
    }

    if (!customer.chatHistory) customer.chatHistory = []
    if (!customer.currentCart) customer.currentCart = { items: [], vendorId: null }

    customer.chatHistory.push({ role: 'user', content: userMessage, timestamp: new Date() })

    const validVendors = Array.isArray(vendors) ? vendors : []
    const validProducts = Array.isArray(products) ? products : []
    const context = prepareContext(validVendors, validProducts)

    // Parse user intent
    const intent = parseUserIntent(userMessage, context, customer.currentCart)
    
    // Update cart if needed
    if (intent.cartAction) {
      customer.currentCart = updateCart(customer.currentCart, intent.cartAction, context)
    }

    // Generate response
    const aiResponse = await getAIResponse(userMessage, customer.chatHistory, context, intent, customer.currentCart)

    customer.chatHistory.push({ role: 'assistant', content: aiResponse.message, timestamp: new Date() })
    await customer.save()

    return NextResponse.json({
      success: true,
      message: aiResponse.message,
      timestamp: new Date(),
      intent: intent.type,
      showConfirmation: aiResponse.showConfirmation,
      cart: customer.currentCart,
      vendorOptions: aiResponse.vendorOptions,
      suggestedActions: aiResponse.suggestedActions
    })

  } catch (error) {
    console.error('❌ Error:', error)
    return NextResponse.json({ error: 'Failed to process', details: error.message }, { status: 500 })
  }
}

// Parse what user wants
function parseUserIntent(message, context, currentCart) {
  const lower = message.toLowerCase().trim()
  
  // Quantity patterns
  const qtyPatterns = [
    /(\d+(?:\.\d+)?)\s*(kg|kgs|kilogram|kilograms)/i,
    /(\d+(?:\.\d+)?)\s*(g|gm|gms|gram|grams)/i,
    /(\d+(?:\.\d+)?)\s*(l|ltr|ltrs|liter|liters|litre|litres)/i,
    /(\d+(?:\.\d+)?)\s*(ml|milliliter|milliliters)/i,
    /(\d+)\s*(pieces?|pcs?|units?|items?|packets?|bottles?|boxes?|dozen|dz)/i,
    /(\d+)\s+(?:of\s+)?(\w+)/i,
    /(?:want|need|give|get)\s+(\d+)\s*/i
  ]

  let quantity = null, unit = null
  for (const pattern of qtyPatterns) {
    const match = lower.match(pattern)
    if (match) {
      quantity = parseFloat(match[1])
      unit = match[2]?.toLowerCase() || 'pieces'
      break
    }
  }

  // Find mentioned product
  let matchedProduct = null
  for (const p of context.products) {
    const pName = p.name.toLowerCase()
    if (lower.includes(pName) || pName.split(' ').some(w => w.length > 3 && lower.includes(w))) {
      matchedProduct = p
      break
    }
  }

  // Determine intent
  const intents = {
    greet: /^(hi|hello|hey|sup|yo|namaste|hola)/i.test(lower),
    showAll: /(show|list|all|available|what|menu|products|items|stock)/i.test(lower),
    search: /(find|search|looking|where|have|got)\s/i.test(lower),
    addToCart: quantity && matchedProduct,
    viewCart: /(cart|basket|my order|what.*order|check.*order)/i.test(lower),
    clearCart: /(clear|empty|remove all|reset)\s*(cart|order|basket)?/i.test(lower),
    removeItem: /(remove|delete|cancel)\s+(\w+)/i.test(lower),
    confirm: /(confirm|yes|proceed|checkout|place|finalize|done|book|submit)/i.test(lower),
    negotiate: /(discount|deal|offer|cheaper|less|reduce|better price|bulk)/i.test(lower),
    help: /(help|how|what can|guide)/i.test(lower),
    thanks: /(thanks|thank you|thx)/i.test(lower),
  }

  let type = 'general'
  let cartAction = null

  if (intents.confirm && (currentCart?.items?.length > 0 || matchedProduct)) {
    type = 'confirm_order'
  } else if (intents.greet) {
    type = 'greeting'
  } else if (intents.clearCart) {
    type = 'clear_cart'
    cartAction = { type: 'clear' }
  } else if (intents.viewCart) {
    type = 'view_cart'
  } else if (intents.addToCart) {
    type = 'add_to_cart'
    cartAction = { type: 'add', product: matchedProduct, quantity, unit: normalizeUnit(unit) }
  } else if (intents.negotiate) {
    type = 'negotiate'
  } else if (intents.showAll) {
    type = 'show_products'
  } else if (intents.search) {
    type = 'search'
  } else if (intents.help) {
    type = 'help'
  } else if (intents.thanks) {
    type = 'thanks'
  }

  return { type, quantity, unit, matchedProduct, cartAction, raw: lower }
}

function normalizeUnit(unit) {
  const map = {
    'kg': 'kg', 'kgs': 'kg', 'kilogram': 'kg', 'kilograms': 'kg',
    'g': 'g', 'gm': 'g', 'gms': 'g', 'gram': 'g', 'grams': 'g',
    'l': 'liter', 'ltr': 'liter', 'ltrs': 'liter', 'liter': 'liter', 'liters': 'liter', 'litre': 'liter', 'litres': 'liter',
    'ml': 'ml', 'milliliter': 'ml', 'milliliters': 'ml',
    'piece': 'pieces', 'pieces': 'pieces', 'pc': 'pieces', 'pcs': 'pieces',
    'unit': 'pieces', 'units': 'pieces', 'item': 'pieces', 'items': 'pieces',
    'packet': 'packets', 'packets': 'packets', 'bottle': 'bottles', 'bottles': 'bottles',
    'box': 'boxes', 'boxes': 'boxes', 'dozen': 'dozen', 'dz': 'dozen'
  }
  return map[unit?.toLowerCase()] || unit || 'pieces'
}

function updateCart(cart, action, context) {
  if (!cart) cart = { items: [], vendorId: null }
  if (!cart.items) cart.items = []

  switch (action.type) {
    case 'add':
      const existing = cart.items.findIndex(i => i.productId === action.product.id)
      const discount = calculateDiscount(action.quantity, action.product.daysUntilExpiry)
      const price = action.product.basePrice + (action.product.sellingPrice - action.product.basePrice) * (1 - discount)
      
      if (existing >= 0) {
        cart.items[existing].quantity += action.quantity
        cart.items[existing].totalPrice = cart.items[existing].quantity * price
      } else {
        cart.items.push({
          productId: action.product.id,
          productName: action.product.name,
          vendorId: action.product.vendorId,
          vendorName: action.product.vendorName,
          quantity: action.quantity,
          unit: action.unit || action.product.priceUnit,
          originalPrice: action.product.sellingPrice,
          negotiatedPrice: price,
          totalPrice: action.quantity * price,
          discount: (discount * 100).toFixed(0)
        })
      }
      if (!cart.vendorId) cart.vendorId = action.product.vendorId
      break

    case 'remove':
      cart.items = cart.items.filter(i => i.productId !== action.productId)
      if (cart.items.length === 0) cart.vendorId = null
      break

    case 'clear':
      cart.items = []
      cart.vendorId = null
      break

    case 'update_quantity':
      const idx = cart.items.findIndex(i => i.productId === action.productId)
      if (idx >= 0) {
        cart.items[idx].quantity = action.quantity
        cart.items[idx].totalPrice = action.quantity * cart.items[idx].negotiatedPrice
      }
      break
  }

  cart.totalAmount = cart.items.reduce((sum, i) => sum + i.totalPrice, 0)
  cart.totalSavings = cart.items.reduce((sum, i) => sum + ((i.originalPrice - i.negotiatedPrice) * i.quantity), 0)
  
  return cart
}

function calculateDiscount(quantity, daysUntilExpiry) {
  let discount = 0.15
  
  if (quantity >= 100) discount = 0.45
  else if (quantity >= 50) discount = 0.40
  else if (quantity >= 20) discount = 0.35
  else if (quantity >= 10) discount = 0.30
  else if (quantity >= 5) discount = 0.25
  
  if (daysUntilExpiry !== null && daysUntilExpiry < 7) {
    discount = Math.min(discount + 0.15, 0.55)
  }
  
  return discount
}

// Generate AI response
async function getAIResponse(userMessage, chatHistory, context, intent, cart) {
  const HF_KEY = process.env.HUGGINGFACE_API_KEY
  
  let response = { message: '', showConfirmation: false, vendorOptions: null, suggestedActions: [] }

  switch (intent.type) {
    case 'greeting':
      response.message = `Hey! 👋 Welcome! I've got ${context.totalProducts} products from ${context.totalVendors} nearby shops.\n\nWhat do you need today? Just tell me like "5 kg rice" or "10 packets milk" and I'll find you the best deal! 🛒`
      response.suggestedActions = ['Show all products', 'Best deals today', 'What discounts?']
      break

    case 'show_products':
      response.message = formatProductList(context)
      response.suggestedActions = context.products.slice(0, 3).map(p => `10 ${p.priceUnit} ${p.name}`)
      break

    case 'add_to_cart':
      const p = intent.matchedProduct
      const disc = calculateDiscount(intent.quantity, p.daysUntilExpiry)
      const price = p.basePrice + (p.sellingPrice - p.basePrice) * (1 - disc)
      const total = price * intent.quantity
      const saved = (p.sellingPrice - price) * intent.quantity

      response.message = `✅ Added to cart!\n\n` +
        `📦 **${p.name}** x ${intent.quantity} ${intent.unit}\n` +
        `💰 ₹${price.toFixed(2)}/${p.priceUnit} (${(disc * 100).toFixed(0)}% off!)\n` +
        `📍 From ${p.vendorName}\n\n` +
        `**Subtotal:** ₹${total.toFixed(2)} | **Saved:** ₹${saved.toFixed(2)}\n\n` +
        (cart.items.length > 0 ? `🛒 Cart: ${cart.items.length} items | ₹${cart.totalAmount?.toFixed(2) || total.toFixed(2)}\n\n` : '') +
        `Want more items or ready to checkout?`
      response.suggestedActions = ['View cart', 'Confirm order', 'Add more items']
      break

    case 'view_cart':
      if (!cart.items?.length) {
        response.message = `Your cart is empty! 🛒\n\nTell me what you need - like "20 pieces maggie" or "5 liters milk"`
        response.suggestedActions = ['Show all products', 'Best deals']
      } else {
        response.message = formatCart(cart)
        response.suggestedActions = ['Confirm order', 'Clear cart', 'Add more']
        response.showConfirmation = true
      }
      break

    case 'clear_cart':
      response.message = `🗑️ Cart cleared! What else can I help you find?`
      response.suggestedActions = ['Show products', 'Best deals']
      break

    case 'confirm_order':
      if (!cart.items?.length && !intent.matchedProduct) {
        response.message = `Your cart is empty! Add some items first.\n\nTry: "10 pieces maggie" or "2 liters milk"`
      } else {
        response.message = `🎉 Great! Let's confirm your order:\n\n` + formatCart(cart || { items: [], totalAmount: 0, totalSavings: 0 }) +
          `\n\n**Click "Place Order" below to confirm!**`
        response.showConfirmation = true
        response.vendorOptions = prepareVendorOptions(context.vendors, context.products, cart)
      }
      response.suggestedActions = ['Edit cart', 'Add more items']
      break

    case 'negotiate':
      response.message = formatDeals(context)
      response.suggestedActions = ['Show all products', '50 pieces bulk order']
      break

    case 'help':
      response.message = `🤖 **How I can help:**\n\n` +
        `• Tell me what you need: "5 kg rice", "20 packets maggie"\n` +
        `• I'll find the best prices from nearby shops\n` +
        `• Bulk orders (10+) get extra discounts!\n` +
        `• Items expiring soon? Even bigger savings!\n\n` +
        `**Commands:**\n` +
        `• "Show products" - See what's available\n` +
        `• "View cart" - Check your order\n` +
        `• "Confirm" - Place your order\n` +
        `• "Clear cart" - Start fresh`
      response.suggestedActions = ['Show products', 'Best deals', 'View cart']
      break

    case 'thanks':
      response.message = `You're welcome! 😊 Happy to help. Need anything else?`
      break

    default:
      if (HF_KEY) {
        const aiText = await callAI(userMessage, chatHistory, context, HF_KEY)
        if (aiText) {
          response.message = aiText
          break
        }
      }
      response.message = `I'm here to help! 🛒\n\n` +
        `Tell me what you need like:\n` +
        `• "10 packets maggie"\n` +
        `• "5 liters milk"\n` +
        `• "Show me all products"\n\n` +
        `I'll find you the best prices from ${context.totalVendors} nearby shops!`
      response.suggestedActions = ['Show all products', 'Best deals', 'Help']
  }

  return response
}

function formatProductList(context) {
  if (!context.products.length) return "No products available right now. Check back soon! 🔄"

  let msg = `🛍️ **Available Products** (${context.totalProducts} items)\n\n`
  
  context.products.forEach((p, i) => {
    const discount = calculateDiscount(10, p.daysUntilExpiry)
    const price = p.basePrice + (p.sellingPrice - p.basePrice) * (1 - discount)
    
    msg += `**${i + 1}. ${p.name}**\n`
    msg += `   💰 ₹${price.toFixed(2)}/${p.priceUnit} `
    msg += `~~₹${p.sellingPrice.toFixed(2)}~~ (${(discount * 100).toFixed(0)}% off)\n`
    msg += `   📦 ${p.quantity}${p.unit} in stock\n`
    msg += `   🏪 ${p.vendorName} (${p.distance.toFixed(1)}km)\n`
    if (p.daysUntilExpiry !== null && p.daysUntilExpiry < 7) {
      msg += `   ⚡ **EXPIRING SOON** - Extra 15% off!\n`
    }
    msg += '\n'
  })

  msg += `💡 **Tip:** Order 10+ for extra discounts! Just say "20 pieces [product]"`
  return msg
}

function formatCart(cart) {
  if (!cart.items?.length) return "Cart is empty!"

  let msg = `🛒 **Your Cart:**\n\n`
  cart.items.forEach((item, i) => {
    msg += `${i + 1}. **${item.productName}** x${item.quantity} ${item.unit}\n`
    msg += `   ₹${item.negotiatedPrice.toFixed(2)}/${item.unit} (${item.discount}% off)\n`
    msg += `   Subtotal: ₹${item.totalPrice.toFixed(2)}\n\n`
  })
  
  msg += `━━━━━━━━━━━━━━━━━━\n`
  msg += `💰 **Total:** ₹${cart.totalAmount?.toFixed(2) || '0.00'}\n`
  msg += `💵 **You Save:** ₹${cart.totalSavings?.toFixed(2) || '0.00'}`
  
  return msg
}

function formatDeals(context) {
  let msg = `🔥 **Today's Best Deals:**\n\n`
  
  const deals = context.products
    .map(p => ({
      ...p,
      discount: calculateDiscount(20, p.daysUntilExpiry),
      expiringSoon: p.daysUntilExpiry !== null && p.daysUntilExpiry < 7
    }))
    .sort((a, b) => b.discount - a.discount)
    .slice(0, 5)

  deals.forEach((p, i) => {
    const price = p.basePrice + (p.sellingPrice - p.basePrice) * (1 - p.discount)
    msg += `${i + 1}. **${p.name}** - ₹${price.toFixed(2)}/${p.priceUnit}\n`
    msg += `   ${(p.discount * 100).toFixed(0)}% off! `
    if (p.expiringSoon) msg += `⚡ Expiring soon!`
    msg += `\n\n`
  })

  msg += `📦 **Bulk Discounts:**\n`
  msg += `• 5+ items: 25% off\n`
  msg += `• 10+ items: 30% off\n`
  msg += `• 20+ items: 35% off\n`
  msg += `• 50+ items: 40% off\n`
  msg += `• 100+ items: 45% off!`

  return msg
}

async function callAI(userMessage, chatHistory, context, apiKey) {
  const systemPrompt = `You are a friendly local shop assistant. Available products:
${context.products.map(p => `- ${p.name}: ₹${p.basePrice}-${p.sellingPrice}/${p.priceUnit}, ${p.quantity}${p.unit} stock`).join('\n')}

Be helpful, suggest products, negotiate prices (up to 45% off for bulk). Keep responses SHORT and friendly. Use emojis sparingly.`

  const messages = chatHistory.slice(-4).map(m => `${m.role === 'user' ? 'Customer' : 'Assistant'}: ${m.content}`).join('\n')

  try {
    const res = await fetch('https://api-inference.huggingface.co/models/microsoft/Phi-3-mini-4k-instruct', {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        inputs: `${systemPrompt}\n\n${messages}\nCustomer: ${userMessage}\nAssistant:`,
        parameters: { max_new_tokens: 300, temperature: 0.7, return_full_text: false }
      }),
      signal: AbortSignal.timeout(8000)
    })

    if (res.ok) {
      const data = await res.json()
      const text = (data[0]?.generated_text || data.generated_text || '').trim()
        .replace(/^(Assistant:|Customer:)/gi, '').trim()
      if (text.length > 20) return text
    }
  } catch (e) {
    console.log('AI unavailable')
  }
  return null
}

function prepareContext(vendors, products) {
  return {
    totalVendors: vendors.length,
    totalProducts: products.length,
    vendors: vendors.map(v => ({
      id: v._id || v.id,
      name: v.shopName || v.name,
      distance: v.distance || 0,
      address: v.address || v.shopAddress?.fullAddress || '',
      phone: v.phone
    })),
    products: products.map(p => ({
      id: p._id || p.id,
      name: p.name,
      vendorName: p.vendorName,
      vendorId: p.vendorId,
      distance: p.distance || 0,
      category: p.category,
      basePrice: p.basePricePerUnit || 0,
      sellingPrice: p.sellingPricePerUnit || 0,
      quantity: p.totalQuantity || 0,
      unit: p.totalUnit || 'unit',
      priceUnit: p.pricePerUnit || p.totalUnit || 'unit',
      daysUntilExpiry: p.usedBy ? Math.floor((new Date(p.usedBy) - new Date()) / 86400000) : null
    }))
  }
}

function prepareVendorOptions(vendors, products, cart) {
  const vendorMap = new Map()
  
  cart?.items?.forEach(item => {
    if (!vendorMap.has(item.vendorId)) {
      const vendor = vendors.find(v => (v.id || v._id) === item.vendorId)
      vendorMap.set(item.vendorId, {
        vendorId: item.vendorId,
        vendorName: item.vendorName,
        phone: vendor?.phone,
        address: vendor?.address || vendor?.shopAddress?.fullAddress,
        distance: vendor?.distance || 0,
        items: []
      })
    }
    vendorMap.get(item.vendorId).items.push(item)
  })

  return Array.from(vendorMap.values())
}

// Handle order placement
async function handleOrderPlacement(userId, orderDetails) {
  try {
    const { vendorId, items, totalAmount, customerNote } = orderDetails

    console.log('🛒 Processing order...', { vendorId, itemCount: items?.length, totalAmount })

    const vendor = await Vendor.findById(vendorId)
    if (!vendor) {
      console.log('❌ Vendor not found:', vendorId)
      return NextResponse.json({ error: 'Vendor not found' }, { status: 404 })
    }

    const customer = await Customer.findOne({ clerkId: userId })
    if (!customer) {
      console.log('❌ Customer not found:', userId)
      return NextResponse.json({ error: 'Customer not found' }, { status: 404 })
    }

    const totalSavings = items.reduce((sum, i) => sum + ((i.originalPrice - i.negotiatedPrice) * i.quantity), 0)

    // Create order document
    const orderData = {
      customerId: customer._id,
      vendorId: vendor._id,
      items: items.map(i => ({
        productId: i.productId || '',
        productName: i.productName,
        quantity: i.quantity,
        unit: i.unit,
        negotiatedPrice: i.negotiatedPrice,
        originalPrice: i.originalPrice,
        totalPrice: i.negotiatedPrice * i.quantity
      })),
      totalAmount,
      totalSavings,
      status: 'pending',
      orderType: 'chat_negotiated',
      deliveryAddress: customer.address || customer.shopAddress?.fullAddress || 'Not provided',
      customerPhone: customer.phone || 'Not provided',
      customerName: customer.name || customer.email || 'Customer',
      customerNote: customerNote || '',
      statusHistory: [{ 
        status: 'pending', 
        timestamp: new Date(), 
        note: 'Order placed via chat' 
      }]
    }

    console.log('📝 Creating order...')
    const order = new Order(orderData)
    await order.save()
    console.log('✅ Order saved:', order._id)

    // Update vendor
    if (!vendor.orders) vendor.orders = []
    vendor.orders.push(order._id)
    vendor.newOrderNotification = true
    await vendor.save()

    // Update customer
    if (!customer.orders) customer.orders = []
    customer.orders.push(order._id)
    customer.currentCart = { items: [], vendorId: null, totalAmount: 0, totalSavings: 0 }

    const confirmMsg = `✅ **Order Placed Successfully!**\n\n` +
      `📋 Order #${order._id.toString().slice(-8).toUpperCase()}\n` +
      `🏪 ${vendor.shopName}\n` +
      `📞 ${vendor.phone || 'N/A'}\n\n` +
      `📦 **Items:**\n${items.map((i, idx) => `${idx + 1}. ${i.productName} x${i.quantity} - ₹${(i.negotiatedPrice * i.quantity).toFixed(2)}`).join('\n')}\n\n` +
      `💰 **Total:** ₹${totalAmount.toFixed(2)}\n` +
      `💵 **Saved:** ₹${totalSavings.toFixed(2)}\n\n` +
      `The vendor has been notified! 🎉`

    customer.chatHistory.push({ role: 'assistant', content: confirmMsg, timestamp: new Date() })
    await customer.save()

    return NextResponse.json({
      success: true,
      message: confirmMsg,
      orderId: order._id.toString(),
      orderNumber: order._id.toString().slice(-8).toUpperCase(),
      status: 'pending'
    })

  } catch (error) {
    console.error('❌ Order error:', error)
    return NextResponse.json({ error: 'Failed to place order', details: error.message }, { status: 500 })
  }
}

async function getCartSummary(cartItems, products, vendors) {
  return NextResponse.json({ success: true, cart: cartItems })
}

export async function GET(request) {
  try {
    const { userId } = await auth()
    if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    await connectDB()
    const customer = await Customer.findOne({ clerkId: userId })
    if (!customer) return NextResponse.json({ error: 'Customer not found' }, { status: 404 })

    return NextResponse.json({
      success: true,
      chatHistory: customer.chatHistory || [],
      currentCart: customer.currentCart || { items: [], vendorId: null }
    })
  } catch (error) {
    console.error('Error:', error)
    return NextResponse.json({ error: 'Failed to fetch' }, { status: 500 })
  }
}