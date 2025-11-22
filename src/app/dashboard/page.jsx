import { auth } from '@clerk/nextjs/server'
import { redirect } from 'next/navigation'
import dbConnect from '@/lib/mongodb'
import User from '@/models/User'

export default async function Dashboard() {
  const { userId } = auth()
  
  if (!userId) {
    redirect('/sign-in')
  }

  await dbConnect()
  const user = await User.findOne({ clerkId: userId })

  if (!user?.isOnboarded) {
    redirect('/onboarding')
  }

  return (
    
      Dashboard
      
        Welcome, {user.role}!
        Email: {user.email}
        Role: {user.role}
        Address: {user.address.street}, {user.address.city}
        Coordinates: {user.location.coordinates[1]}, {user.location.coordinates[0]}
      
    
  )
}