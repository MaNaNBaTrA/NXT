import { auth, currentUser } from '@clerk/nextjs/server';
import { NextResponse } from 'next/server';
import dbConnect from '@/lib/mongodb';
import Customer from '@/models/Customer';

export async function POST(request) {
  try {
    // Get authenticated user
    const authResult = await auth();
    const userId = authResult?.userId;
    
    if (!userId) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized' },
        { status: 401 }
      );
    }

    await dbConnect();
    
    // Find customer by Clerk ID
    let customer = await Customer.findOne({ clerkId: userId });
    
    if (!customer) {
      // If customer doesn't exist, create a basic one
      const clerkUser = await currentUser();
      customer = await Customer.create({
        clerkId: userId,
        email: clerkUser?.emailAddresses[0]?.emailAddress || 'unknown@email.com',
        chatHistory: []
      });
    }

    // Get or create current chat session
    let currentChat = customer.chatHistory[customer.chatHistory.length - 1];
    
    // If no chat or last chat is old (>24 hours), create new session
    const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
    if (!currentChat || new Date(currentChat.createdAt) < oneDayAgo) {
      const chatId = `chat_${Date.now()}`;
      currentChat = {
        _id: chatId,
        messages: [],
        createdAt: new Date(),
        updatedAt: new Date()
      };
      customer.chatHistory.push(currentChat);
      await customer.save();
    }

    return NextResponse.json({
      success: true,
      chatId: currentChat._id,
      history: currentChat.messages || []
    });

  } catch (error) {
    console.error('Chat initialization error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to initialize chat' },
      { status: 500 }
    );
  }
}