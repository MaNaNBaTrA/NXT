// FILE: src/components/ChatInterface.jsx
'use client'
import { useState, useEffect, useRef } from 'react'
import ChatMessage from './ChatMessage'

export default function ChatInterface({ vendors = [], products = [], customer = null, onProfileClick = null }) {
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [cart, setCart] = useState({ items: [], totalAmount: 0, totalSavings: 0 })
  const [showOrderModal, setShowOrderModal] = useState(false)
  const [vendorOptions, setVendorOptions] = useState(null)
  const [suggestedActions, setSuggestedActions] = useState(['Show all products', 'Best deals', 'Help'])
  const [orderNote, setOrderNote] = useState('')
  const [placingOrder, setPlacingOrder] = useState(false)
  const messagesEndRef = useRef(null)

  useEffect(() => {
    loadChatHistory()
  }, [])

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const loadChatHistory = async () => {
    try {
      const res = await fetch('/api/chat')
      if (res.ok) {
        const data = await res.json()
        if (data.chatHistory?.length) {
          setMessages(data.chatHistory.map(m => ({
            role: m.role,
            content: m.content,
            timestamp: new Date(m.timestamp)
          })))
        }
        if (data.currentCart) setCart(data.currentCart)
      }
    } catch (e) {
      console.error('Failed to load history:', e)
    }
  }

  const sendMessage = async (text = input) => {
    if (!text.trim() || loading) return

    const userMsg = { role: 'user', content: text.trim(), timestamp: new Date() }
    setMessages(prev => [...prev, userMsg])
    setInput('')
    setLoading(true)

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userMessage: text.trim(), vendors, products })
      })

      const data = await res.json()

      if (data.success) {
        setMessages(prev => [...prev, {
          role: 'assistant',
          content: data.message,
          timestamp: new Date(data.timestamp)
        }])

        if (data.cart) setCart(data.cart)
        if (data.suggestedActions) setSuggestedActions(data.suggestedActions)
        if (data.showConfirmation) {
          setVendorOptions(data.vendorOptions)
        }
      } else {
        setMessages(prev => [...prev, {
          role: 'assistant',
          content: `❌ ${data.error || 'Something went wrong. Try again!'}`,
          timestamp: new Date()
        }])
      }
    } catch (error) {
      setMessages(prev => [...prev, {
        role: 'assistant',
        content: '❌ Connection error. Please try again.',
        timestamp: new Date()
      }])
    } finally {
      setLoading(false)
    }
  }

  const placeOrder = async () => {
    if (!cart.items?.length) return
    
    // Check if customer has phone and address
    if (!customer?.phone || !customer?.address) {
      alert('Please add your phone number and delivery address in your profile before placing an order.')
      if (onProfileClick) onProfileClick()
      return
    }
    
    setPlacingOrder(true)

    try {
      const vendorId = cart.items[0]?.vendorId || cart.vendorId
      
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'place_order',
          orderDetails: {
            vendorId,
            items: cart.items,
            totalAmount: cart.totalAmount,
            customerNote: orderNote
          }
        })
      })

      const data = await res.json()

      if (data.success) {
        setMessages(prev => [...prev, {
          role: 'assistant',
          content: data.message,
          timestamp: new Date()
        }])
        setCart({ items: [], totalAmount: 0, totalSavings: 0 })
        setShowOrderModal(false)
        setOrderNote('')
        setSuggestedActions(['Show products', 'View my orders'])
      } else {
        alert(data.error || 'Failed to place order')
      }
    } catch (error) {
      alert('Failed to place order. Try again.')
    } finally {
      setPlacingOrder(false)
    }
  }

  const clearCart = () => {
    setCart({ items: [], totalAmount: 0, totalSavings: 0 })
    sendMessage('clear cart')
  }

  return (
    <div className="flex flex-col h-full bg-gray-50">
      {/* Header */}
      <div className="bg-gradient-to-r from-green-600 to-green-700 text-white p-4 shadow-lg">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold">🛒 Shop Assistant</h2>
            <p className="text-green-100 text-sm">
              {products.length} products • {vendors.length} shops nearby
            </p>
          </div>
          {cart.items?.length > 0 && (
            <button
              onClick={() => setShowOrderModal(true)}
              className="bg-white text-green-700 px-4 py-2 rounded-full font-semibold flex items-center gap-2 hover:bg-green-50 transition-all shadow-md"
            >
              <span className="text-lg">🛒</span>
              <span>{cart.items.length}</span>
              <span className="hidden sm:inline">• ₹{cart.totalAmount?.toFixed(0)}</span>
            </button>
          )}
        </div>
      </div>

      {/* Profile Incomplete Warning */}
      {(!customer?.phone || !customer?.address) && (
        <div 
          onClick={onProfileClick}
          className="bg-yellow-50 border-b border-yellow-200 px-4 py-2 flex items-center justify-between cursor-pointer hover:bg-yellow-100 transition-all"
        >
          <p className="text-sm text-yellow-800">
            ⚠️ Add your phone & address to place orders
          </p>
          <span className="text-yellow-600 text-sm font-medium">Complete Profile →</span>
        </div>
      )}

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.length === 0 && (
          <div className="text-center py-8">
            <div className="text-6xl mb-4">👋</div>
            <h3 className="text-xl font-semibold text-gray-700 mb-2">Welcome!</h3>
            <p className="text-gray-500 mb-4">
              Tell me what you need and I'll find the best deals from nearby shops!
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              {['Show all products', '10 liters milk', '20 pieces maggie'].map(suggestion => (
                <button
                  key={suggestion}
                  onClick={() => sendMessage(suggestion)}
                  className="bg-white border border-green-300 text-green-700 px-4 py-2 rounded-full text-sm hover:bg-green-50 transition-all"
                >
                  {suggestion}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((msg, i) => (
          <ChatMessage key={i} message={msg} />
        ))}

        {loading && (
          <div className="flex items-center gap-2 text-gray-500">
            <div className="flex space-x-1">
              <div className="w-2 h-2 bg-green-500 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
              <div className="w-2 h-2 bg-green-500 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
              <div className="w-2 h-2 bg-green-500 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
            </div>
            <span className="text-sm">Finding best deals...</span>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Quick Actions */}
      {suggestedActions.length > 0 && (
        <div className="px-4 pb-2">
          <div className="flex flex-wrap gap-2">
            {suggestedActions.map((action, i) => (
              <button
                key={i}
                onClick={() => sendMessage(action)}
                disabled={loading}
                className="bg-white border border-gray-200 text-gray-700 px-3 py-1.5 rounded-full text-sm hover:border-green-400 hover:text-green-700 transition-all disabled:opacity-50"
              >
                {action}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Cart Summary Bar */}
      {cart.items?.length > 0 && (
        <div className="bg-green-50 border-t border-green-200 px-4 py-3">
          <div className="flex items-center justify-between">
            <div>
              <span className="font-semibold text-green-800">
                🛒 {cart.items.length} item{cart.items.length > 1 ? 's' : ''} 
              </span>
              <span className="text-green-700 ml-2">₹{cart.totalAmount?.toFixed(2)}</span>
              {cart.totalSavings > 0 && (
                <span className="text-green-600 text-sm ml-2">
                  (Save ₹{cart.totalSavings?.toFixed(2)})
                </span>
              )}
            </div>
            <div className="flex gap-2">
              <button
                onClick={clearCart}
                className="text-red-600 text-sm hover:underline"
              >
                Clear
              </button>
              <button
                onClick={() => setShowOrderModal(true)}
                className="bg-green-600 text-white px-4 py-1.5 rounded-full text-sm font-semibold hover:bg-green-700 transition-all"
              >
                Confirm Order →
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Input */}
      <div className="p-4 bg-white border-t shadow-lg">
        <div className="flex gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && sendMessage()}
            placeholder='Try "20 pieces maggie" or "show products"...'
            disabled={loading}
            className="flex-1 border border-gray-300 rounded-full px-4 py-3 focus:outline-none focus:border-green-500 focus:ring-2 focus:ring-green-200 transition-all"
          />
          <button
            onClick={() => sendMessage()}
            disabled={loading || !input.trim()}
            className="bg-green-600 text-white px-6 py-3 rounded-full font-semibold hover:bg-green-700 disabled:bg-gray-300 disabled:cursor-not-allowed transition-all"
          >
            Send
          </button>
        </div>
      </div>

      {/* Order Confirmation Modal */}
      {showOrderModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-md w-full max-h-[80vh] overflow-y-auto shadow-2xl">
            <div className="bg-green-600 text-white p-4 rounded-t-2xl">
              <h3 className="text-xl font-bold">📋 Confirm Your Order</h3>
            </div>

            <div className="p-4 space-y-4">
              {/* Items */}
              <div className="space-y-3">
                {cart.items?.map((item, i) => (
                  <div key={i} className="flex justify-between items-start p-3 bg-gray-50 rounded-lg">
                    <div>
                      <p className="font-semibold">{item.productName}</p>
                      <p className="text-sm text-gray-600">
                        {item.quantity} {item.unit} × ₹{item.negotiatedPrice?.toFixed(2)}
                      </p>
                      <p className="text-xs text-green-600">{item.discount}% off!</p>
                    </div>
                    <p className="font-semibold">₹{item.totalPrice?.toFixed(2)}</p>
                  </div>
                ))}
              </div>

              {/* Vendor Info */}
              {cart.items?.[0]?.vendorName && (
                <div className="p-3 bg-blue-50 rounded-lg">
                  <p className="text-sm text-blue-800">
                    🏪 <strong>{cart.items[0].vendorName}</strong>
                  </p>
                </div>
              )}

              {/* Delivery Info */}
              <div className="p-3 bg-green-50 rounded-lg">
                <p className="text-sm font-medium text-green-800 mb-1">📍 Delivery to:</p>
                {customer?.address ? (
                  <>
                    <p className="text-sm text-green-700">{customer.address}</p>
                    <p className="text-sm text-green-700">📞 {customer.phone}</p>
                  </>
                ) : (
                  <p 
                    onClick={() => { setShowOrderModal(false); onProfileClick?.() }}
                    className="text-sm text-orange-600 cursor-pointer hover:underline"
                  >
                    ⚠️ Add delivery address →
                  </p>
                )}
              </div>

              {/* Note */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Add a note (optional)
                </label>
                <textarea
                  value={orderNote}
                  onChange={(e) => setOrderNote(e.target.value)}
                  placeholder="Any special requests..."
                  className="w-full border rounded-lg p-2 text-sm focus:outline-none focus:border-green-500"
                  rows={2}
                />
              </div>

              {/* Totals */}
              <div className="border-t pt-3 space-y-2">
                <div className="flex justify-between text-gray-600">
                  <span>Subtotal</span>
                  <span>₹{(cart.totalAmount + cart.totalSavings)?.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-green-600">
                  <span>Discount</span>
                  <span>-₹{cart.totalSavings?.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-xl font-bold">
                  <span>Total</span>
                  <span>₹{cart.totalAmount?.toFixed(2)}</span>
                </div>
              </div>

              {/* Buttons */}
              <div className="flex gap-3 pt-2">
                <button
                  onClick={() => setShowOrderModal(false)}
                  className="flex-1 border border-gray-300 text-gray-700 py-3 rounded-full font-semibold hover:bg-gray-50 transition-all"
                >
                  Cancel
                </button>
                <button
                  onClick={placeOrder}
                  disabled={placingOrder || !cart.items?.length}
                  className="flex-1 bg-green-600 text-white py-3 rounded-full font-semibold hover:bg-green-700 disabled:bg-gray-300 transition-all flex items-center justify-center gap-2"
                >
                  {placingOrder ? (
                    <>
                      <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      Placing...
                    </>
                  ) : (
                    <>🛒 Place Order</>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}