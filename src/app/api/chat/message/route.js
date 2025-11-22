import { auth } from '@clerk/nextjs/server';
import { NextResponse } from 'next/server';
import dbConnect from '@/lib/mongodb';
import Customer from '@/models/Customer';
import Product from '@/models/Product';
import Vendor from '@/models/Vendor';

const HF_API_KEY = process.env.HUGGING_FACE_API_KEY;
const HF_MODEL = 'mistralai/Mistral-7B-Instruct-v0.2';

async function queryHuggingFace(messages, context) {
  const systemPrompt = `You are a helpful shopping assistant AI. The user wants to buy groceries.

Context: ${JSON.stringify(context)}

Instructions:
1. If user mentions items to buy (e.g., "20 eggs", "1kg tomatoes"), respond with: SEARCH: <item> <quantity>
2. If user asks for recipes, respond with: RECIPES
3. If user wants combo offers, respond with: COMBO
4. Otherwise, provide helpful advice about shopping

Examples:
User: "I need 20 eggs"
Assistant: SEARCH: eggs 20

User: "What can I cook?"
Assistant: RECIPES

Be concise and natural.`;

  const conversationText = messages.map(m => `${m.role}: ${m.content}`).join('\n');
  const prompt = `${systemPrompt}\n\n${conversationText}\nassistant:`;

  try {
    const response = await fetch(
      `https://api-inference.huggingface.co/models/${HF_MODEL}`,
      {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${HF_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          inputs: prompt,
          parameters: {
            max_new_tokens: 200,
            temperature: 0.7,
            top_p: 0.9,
            return_full_text: false
          }
        })
      }
    );

    if (!response.ok) {
      throw new Error(`HF API error: ${response.status}`);
    }

    const data = await response.json();
    return data[0]?.generated_text || data.generated_text || '';
  } catch (error) {
    console.error('Hugging Face API error:', error);
    // Fallback response
    return 'I can help you find groceries nearby. What would you like to buy?';
  }
}

function parseAIResponse(aiResponse) {
  const response = aiResponse.trim();
  
  if (response.startsWith('SEARCH:')) {
    const searchQuery = response.replace('SEARCH:', '').trim();
    return { action: 'search', query: searchQuery };
  }
  
  if (response.includes('RECIPES')) {
    return { action: 'recipes' };
  }
  
  if (response.includes('COMBO')) {
    return { action: 'combo' };
  }
  
  return { action: 'chat', response };
}

async function searchProducts(query, location) {
  const { lat, lng } = location;
  
  // Extract quantity and item
  const quantityMatch = query.match(/(\d+)\s*([a-zA-Z\s]+)/);
  const quantity = quantityMatch ? parseInt(quantityMatch[1]) : 1;
  const item = quantityMatch ? quantityMatch[2].trim() : query;

  // Find nearby vendors using geospatial query
  const vendors = await Vendor.find({
    location: {
      $near: {
        $geometry: {
          type: 'Point',
          coordinates: [lng, lat]
        },
        $maxDistance: 5000 // 5km radius
      }
    },
    isActive: true
  }).limit(10);

  const vendorIds = vendors.map(v => v._id);

  // Search products
  const products = await Product.find({
    vendor: { $in: vendorIds },
    isAvailable: true,
    $or: [
      { name: { $regex: item, $options: 'i' } },
      { category: { $regex: item, $options: 'i' } },
      { description: { $regex: item, $options: 'i' } }
    ]
  }).populate('vendor');

  // Group by shop
  const shopMap = new Map();
  
  products.forEach(product => {
    const vendor = product.vendor;
    const vendorId = vendor._id.toString();
    
    if (!shopMap.has(vendorId)) {
      const distance = calculateDistance(
        lat, lng,
        vendor.location.coordinates[1],
        vendor.location.coordinates[0]
      );
      
      shopMap.set(vendorId, {
        vendorId: vendor._id,
        shopId: vendorId,
        shopName: vendor.shopName,
        distance,
        rating: vendor.rating || 4.0,
        products: []
      });
    }
    
    const daysToExpiry = Math.ceil(
      (new Date(product.usedBy) - new Date()) / (1000 * 60 * 60 * 24)
    );
    
    shopMap.get(vendorId).products.push({
      id: product._id,
      name: product.name,
      quantity: product.quantity,
      unit: product.unit,
      basePrice: product.basePrice,
      sellingPrice: product.sellingPrice,
      daysToExpiry
    });
  });

  return Array.from(shopMap.values())
    .sort((a, b) => a.distance - b.distance)
    .slice(0, 5); // Return top 5 closest shops
}

function calculateDistance(lat1, lon1, lat2, lon2) {
  const R = 6371; // Earth's radius in km
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a = 
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function toRad(degrees) {
  return degrees * (Math.PI / 180);
}

export async function POST(request) {
  try {
    // Authenticate user
    const authResult = await auth();
    const userId = authResult?.userId;
    
    if (!userId) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized' },
        { status: 401 }
      );
    }

    await dbConnect();
    
    const { chatId, message, location } = await request.json();
    
    // Find customer
    const customer = await Customer.findOne({ clerkId: userId });
    
    if (!customer) {
      return NextResponse.json(
        { success: false, error: 'Customer not found' },
        { status: 404 }
      );
    }

    // Find chat session
    let chatSession = customer.chatHistory.find(c => c._id.toString() === chatId);
    
    if (!chatSession) {
      chatSession = {
        _id: chatId,
        messages: [],
        createdAt: new Date(),
        updatedAt: new Date()
      };
      customer.chatHistory.push(chatSession);
    }

    // Add user message
    const userMessage = {
      role: 'user',
      content: message,
      timestamp: new Date()
    };
    chatSession.messages.push(userMessage);

    // Query Hugging Face AI
    const context = {
      location,
      recentMessages: chatSession.messages.slice(-5)
    };

    const aiResponse = await queryHuggingFace(chatSession.messages.slice(-10), context);
    const parsed = parseAIResponse(aiResponse);

    let responseData = {};
    let responseText = '';

    // Handle actions
    if (parsed.action === 'search') {
      const shops = await searchProducts(parsed.query, location);
      responseText = shops.length > 0 
        ? `I found ${shops.length} shops nearby with ${parsed.query}. Here are your options:`
        : `Sorry, I couldn't find any shops with ${parsed.query} nearby. Try searching for something else!`;
      responseData.shops = shops;
    } else if (parsed.action === 'recipes') {
      responseText = 'To suggest recipes, I need to know what items you have or plan to buy. What groceries are you interested in?';
    } else if (parsed.action === 'combo') {
      responseText = 'Please select a shop first, then I can create a combo offer for you!';
    } else {
      responseText = parsed.response;
    }

    // Add assistant message
    const assistantMessage = {
      role: 'assistant',
      content: responseText,
      data: responseData,
      timestamp: new Date()
    };
    chatSession.messages.push(assistantMessage);

    // Update timestamp
    chatSession.updatedAt = new Date();

    // Save to database
    await customer.save();

    return NextResponse.json({
      success: true,
      response: responseText,
      data: responseData
    });

  } catch (error) {
    console.error('Message processing error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to process message', details: error.message },
      { status: 500 }
    );
  }
}