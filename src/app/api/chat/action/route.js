import { NextResponse } from 'next/server';
import dbConnect from '@/lib/mongodb';
import Customer from '@/models/Customer';
import Product from '@/models/Product';

const HF_API_KEY = process.env.HUGGING_FACE_API_KEY;
const HF_MODEL = 'mistralai/Mistral-7B-Instruct-v0.2';

async function queryHuggingFace(prompt) {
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
            max_new_tokens: 300,
            temperature: 0.7
          }
        })
      }
    );
    const data = await response.json();
    return data[0]?.generated_text || data.generated_text || '';
  } catch (error) {
    console.error('HF API error:', error);
    throw error;
  }
}

export async function POST(request) {
  try {
    await dbConnect();
    const { chatId, action, data, location } = await request.json();
    
    const customerId = 'demo_customer_123';
    const customer = await Customer.findOne({ clerkId: customerId });
    
    let responseText = '';
    let responseData = {};

    if (action === 'select') {
      // Shop selected - ask AI what to suggest next
      const prompt = `User selected shop "${data.shopName}" which is ${data.distance}km away with products: ${JSON.stringify(data.products)}. What should I suggest to the user? Options: bargain, combo offer, recipes, place order. Respond concisely.`;
      
      const aiResponse = await queryHuggingFace(prompt);
      responseText = `Great choice! ${data.shopName} is ${data.distance.toFixed(1)}km away. ${aiResponse}`;
      
      // Store selected shop in context
      responseData.selectedShop = data;

    } else if (action === 'bargain') {
      // AI suggests bargain price
      const totalPrice = data.products.reduce((sum, p) => sum + p.sellingPrice, 0);
      const prompt = `User wants to bargain. Current total price is ₹${totalPrice}. Products: ${JSON.stringify(data.products)}. Suggest a reasonable bargain price that's 10-15% less. Respond with just the number.`;
      
      const aiResponse = await queryHuggingFace(prompt);
      const suggestedPrice = parseFloat(aiResponse.match(/\d+\.?\d*/)?.[0] || (totalPrice * 0.85));
      
      responseText = `I suggest offering ₹${suggestedPrice.toFixed(2)} (${((1 - suggestedPrice/totalPrice) * 100).toFixed(0)}% discount). Shall I send this offer to ${data.shopName}?`;
      responseData.bargainPrice = suggestedPrice;

    } else if (action === 'recipes') {
      // AI generates recipes
      const items = data.products.map(p => p.name).join(', ');
      const prompt = `User bought: ${items}. Suggest 2-3 simple recipes using these ingredients. Format: Recipe Name | Ingredients | Time | Difficulty. Be concise.`;
      
      const aiResponse = await queryHuggingFace(prompt);
      
      // Parse AI response into structured recipes
      const recipeLines = aiResponse.split('\n').filter(l => l.includes('|'));
      const recipes = recipeLines.map(line => {
        const parts = line.split('|').map(p => p.trim());
        return {
          name: parts[0] || 'Recipe',
          ingredients: parts[1] || '',
          time: parts[2] || '30 mins',
          difficulty: parts[3] || 'Medium',
          description: `A delicious recipe using ${items}`
        };
      });
      
      responseText = 'Based on your items, here are some recipe suggestions:';
      responseData.recipes = recipes;

    } else if (action === 'combo') {
      // AI generates combo offer
      const products = data.products || [];
      const totalBase = products.reduce((sum, p) => sum + p.basePrice, 0);
      const totalSelling = products.reduce((sum, p) => sum + p.sellingPrice, 0);
      
      // Check for near-expiry items
      const expiringProducts = products.filter(p => p.daysToExpiry <= 5);
      const discount = expiringProducts.length > 0 ? 15 : 10;
      
      const comboPrice = Math.max(totalSelling * (1 - discount/100), totalBase * 1.12);
      
      const prompt = `Create a combo offer message. Original price: ₹${totalSelling}, Combo price: ₹${comboPrice.toFixed(2)}, Discount: ${discount}%, Products: ${products.length}. ${expiringProducts.length > 0 ? 'Some items expiring soon!' : ''} Be enthusiastic and brief.`;
      
      const aiResponse = await queryHuggingFace(prompt);
      
      responseText = aiResponse;
      responseData.combo = {
        originalPrice: totalSelling.toFixed(2),
        comboPrice: comboPrice.toFixed(2),
        discount,
        savings: (totalSelling - comboPrice).toFixed(2)
      };

    } else if (action === 'order') {
      responseText = `Order confirmed! Your order from ${data.shopName || 'the shop'} has been placed successfully. The vendor will prepare your items shortly.`;
    }

    // Save interaction to chat history
    const chatSession = customer.chatHistory.find(c => c._id.toString() === chatId);
    if (chatSession) {
      chatSession.messages.push({
        role: 'assistant',
        content: responseText,
        data: responseData,
        timestamp: new Date()
      });
      await customer.save();
    }

    return NextResponse.json({
      success: true,
      response: responseText,
      data: responseData
    });

  } catch (error) {
    console.error('Action error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to process action' },
      { status: 500 }
    );
  }
}