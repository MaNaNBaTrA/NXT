'use client'
import React, { useState, useRef, useEffect } from 'react';
import { Send, ShoppingCart, MapPin, Bot, User, Loader } from 'lucide-react';

const CustomerAIChat = () => {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [chatId, setChatId] = useState(null);
  const [userLocation, setUserLocation] = useState(null);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    initializeChat();
    getUserLocation();
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const getUserLocation = () => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          setUserLocation({
            lat: position.coords.latitude,
            lng: position.coords.longitude
          });
        },
        (error) => {
          console.error('Location error:', error);
          setUserLocation({ lat: 28.6139, lng: 77.2090 });
        }
      );
    }
  };

  const initializeChat = async () => {
    try {
      const response = await fetch('/api/chat/initialize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });
      const data = await response.json();
      
      if (data.success) {
        setChatId(data.chatId);
        if (data.history && data.history.length > 0) {
          setMessages(data.history);
        } else {
          setMessages([{
            role: 'assistant',
            content: 'Hello! I\'m your AI shopping assistant. What would you like to buy today? (e.g., "20 eggs", "1kg tomatoes")',
            timestamp: new Date()
          }]);
        }
      }
    } catch (error) {
      console.error('Chat initialization error:', error);
    }
  };

  const handleSend = async () => {
    if (!input.trim() || !userLocation || !chatId) return;

    const userMessage = {
      role: 'user',
      content: input,
      timestamp: new Date()
    };

    setMessages(prev => [...prev, userMessage]);
    setInput('');
    setLoading(true);

    try {
      const response = await fetch('/api/chat/message', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chatId,
          message: input,
          location: userLocation
        })
      });

      const data = await response.json();

      if (data.success) {
        const assistantMessage = {
          role: 'assistant',
          content: data.response,
          data: data.data,
          timestamp: new Date()
        };
        setMessages(prev => [...prev, assistantMessage]);
      }
    } catch (error) {
      console.error('Message error:', error);
      const errorMessage = {
        role: 'assistant',
        content: 'Sorry, I encountered an error. Please try again.',
        timestamp: new Date()
      };
      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setLoading(false);
    }
  };

  const renderMessage = (msg, idx) => {
    const isUser = msg.role === 'user';
    
    return (
      <div key={idx} className={`flex gap-3 ${isUser ? 'flex-row-reverse' : 'flex-row'}`}>
        <div className={`flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center ${
          isUser ? 'bg-blue-500' : 'bg-purple-500'
        }`}>
          {isUser ? <User size={16} className="text-white" /> : <Bot size={16} className="text-white" />}
        </div>
        
        <div className={`max-w-2xl ${isUser ? 'bg-blue-500 text-white' : 'bg-white text-gray-800'} rounded-2xl p-4 shadow-md`}>
          <p className="text-sm whitespace-pre-wrap">{msg.content}</p>
          
          {msg.data && msg.data.shops && msg.data.shops.length > 0 && (
            <div className="mt-4 space-y-3">
              {msg.data.shops.map((shop, shopIdx) => (
                <div key={shopIdx} className="bg-gray-50 rounded-xl p-4 border border-gray-200">
                  <div className="flex justify-between items-start mb-3">
                    <div>
                      <h3 className="font-bold text-lg text-gray-800">{shop.shopName}</h3>
                      <div className="flex items-center gap-3 mt-1 text-sm text-gray-600">
                        <span className="flex items-center gap-1">
                          <MapPin size={14} />
                          {shop.distance.toFixed(1)}km away
                        </span>
                        <span>⭐ {shop.rating}</span>
                      </div>
                    </div>
                  </div>
                  
                  <div className="space-y-2">
                    {shop.products.map((product, pIdx) => (
                      <div key={pIdx} className="bg-white rounded-lg p-3">
                        <div className="flex justify-between items-center">
                          <div>
                            <p className="font-semibold text-gray-800">{product.name}</p>
                            <p className="text-sm text-gray-600">{product.quantity} {product.unit}</p>
                            <p className="text-xs text-gray-500">Expires in {product.daysToExpiry} days</p>
                          </div>
                          <div className="text-right">
                            <p className="text-lg font-bold text-green-600">₹{product.sellingPrice}</p>
                            <p className="text-xs text-gray-400 line-through">₹{product.basePrice}</p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                  
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <button
                      onClick={() => handleAction('select', shop)}
                      className="bg-blue-500 text-white py-2 rounded-lg text-sm font-semibold hover:bg-blue-600 transition"
                    >
                      Select Shop
                    </button>
                    <button
                      onClick={() => handleAction('bargain', shop)}
                      className="bg-orange-500 text-white py-2 rounded-lg text-sm font-semibold hover:bg-orange-600 transition"
                    >
                      Bargain
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {msg.data && msg.data.recipes && msg.data.recipes.length > 0 && (
            <div className="mt-4 space-y-3">
              <h4 className="font-bold text-gray-800">Recipe Suggestions:</h4>
              {msg.data.recipes.map((recipe, rIdx) => (
                <div key={rIdx} className="bg-gradient-to-r from-green-50 to-blue-50 rounded-lg p-3">
                  <h5 className="font-bold text-gray-800">{recipe.name}</h5>
                  <p className="text-sm text-gray-600 mt-1">{recipe.description}</p>
                  <p className="text-xs text-gray-500 mt-1">Time: {recipe.time} • {recipe.difficulty}</p>
                </div>
              ))}
            </div>
          )}

          {msg.data && msg.data.combo && (
            <div className="mt-4 bg-gradient-to-r from-purple-100 to-pink-100 rounded-lg p-4">
              <h4 className="font-bold text-lg mb-2">🎉 Combo Offer!</h4>
              <div className="space-y-2">
                <div className="flex justify-between">
                  <span>Original Price:</span>
                  <span className="line-through">₹{msg.data.combo.originalPrice}</span>
                </div>
                <div className="flex justify-between text-green-600 font-bold text-lg">
                  <span>Combo Price:</span>
                  <span>₹{msg.data.combo.comboPrice}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span>You Save:</span>
                  <span className="text-green-600">₹{msg.data.combo.savings} ({msg.data.combo.discount}%)</span>
                </div>
              </div>
              <button
                onClick={() => handleAction('order', msg.data.combo)}
                className="w-full bg-gradient-to-r from-purple-500 to-pink-500 text-white py-2 rounded-lg font-semibold mt-3 hover:from-purple-600 hover:to-pink-600 transition"
              >
                Accept Combo & Order
              </button>
            </div>
          )}
        </div>
      </div>
    );
  };

  const handleAction = async (action, data) => {
    setLoading(true);
    try {
      const response = await fetch('/api/chat/action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chatId,
          action,
          data,
          location: userLocation
        })
      });

      const result = await response.json();
      
      if (result.success) {
        const assistantMessage = {
          role: 'assistant',
          content: result.response,
          data: result.data,
          timestamp: new Date()
        };
        setMessages(prev => [...prev, assistantMessage]);
      }
    } catch (error) {
      console.error('Action error:', error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-screen bg-gradient-to-br from-blue-50 to-purple-50">
      <div className="bg-white shadow-md p-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="bg-gradient-to-r from-blue-500 to-purple-500 p-2 rounded-lg">
            <ShoppingCart className="text-white" size={24} />
          </div>
          <div>
            <h1 className="text-xl font-bold text-gray-800">AI Shopping Assistant</h1>
            <p className="text-sm text-gray-500">Powered by Hugging Face AI</p>
          </div>
        </div>
        {userLocation && (
          <div className="flex items-center gap-2 text-sm text-gray-600">
            <MapPin size={16} />
            <span>Location Active</span>
          </div>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.map((msg, idx) => renderMessage(msg, idx))}
        
        {loading && (
          <div className="flex gap-3">
            <div className="flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center bg-purple-500">
              <Bot size={16} className="text-white" />
            </div>
            <div className="bg-white rounded-2xl p-4 shadow-md">
              <div className="flex gap-2">
                <Loader className="animate-spin text-purple-500" size={20} />
                <span className="text-sm text-gray-600">AI is thinking...</span>
              </div>
            </div>
          </div>
        )}
        
        <div ref={messagesEndRef} />
      </div>

      <div className="bg-white border-t p-4">
        <div className="flex gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyPress={(e) => e.key === 'Enter' && handleSend()}
            placeholder="Ask me anything... (e.g., '20 eggs', 'show recipes')"
            className="flex-1 border rounded-full px-4 py-3 focus:outline-none focus:ring-2 focus:ring-blue-500"
            disabled={loading || !userLocation}
          />
          <button
            onClick={handleSend}
            disabled={loading || !userLocation}
            className="bg-gradient-to-r from-blue-500 to-purple-500 text-white p-3 rounded-full hover:from-blue-600 hover:to-purple-600 transition disabled:opacity-50"
          >
            <Send size={20} />
          </button>
        </div>
      </div>
    </div>
  );
};

export default CustomerAIChat;