'use client'

import { useEffect, useState } from 'react'
import { useAuth } from '@clerk/nextjs'
import { useRouter } from 'next/navigation'

export default function HomePage() {
  const { isSignedIn, isLoaded } = useAuth()
  const router = useRouter()
  const [checking, setChecking] = useState(true)

  useEffect(() => {
    const checkUserStatus = async () => {
      if (!isLoaded) return

      if (isSignedIn) {
        try {
          console.log('Checking user status...')
          const response = await fetch('/api/user/check')
          const data = await response.json()
          
          console.log('User check response:', data)

          // Handle different response scenarios
          if (response.status === 401) {
            console.log('Unauthorized - redirecting to onboarding')
            router.push('/onboarding')
            return
          }

          if (data.error) {
            console.error('Error from API:', data.error)
            router.push('/onboarding')
            return
          }

          // Check if user exists and onboarding is completed
          if (data.exists && data.onboardingCompleted) {
            console.log('User onboarded, redirecting to dashboard...')
            // Redirect to appropriate dashboard based on role
            if (data.role === 'customer') {
              router.push('/customer')
            } else if (data.role === 'vendor') {
              router.push('/vendor')
            } else {
              console.log('Unknown role, redirecting to onboarding')
              router.push('/onboarding')
            }
          } else {
            // User doesn't exist or onboarding not completed
            console.log('User needs onboarding')
            router.push('/onboarding')
          }
        } catch (error) {
          console.error('Error checking user status:', error)
          router.push('/onboarding')
        } finally {
          setChecking(false)
        }
      } else {
        // User is not signed in, show landing page
        setChecking(false)
      }
    }

    checkUserStatus()
  }, [isSignedIn, isLoaded, router])

  if (!isLoaded || (isSignedIn && checking)) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center px-4">
      <div className="max-w-4xl mx-auto text-center">
        <h1 className="text-5xl font-bold text-gray-900 mb-6">
          Welcome to MyMarketplace
        </h1>
        <p className="text-xl text-gray-600 mb-8">
          Connect with local vendors or grow your business by selling to customers in your area
        </p>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-12">
          <div className="bg-white p-8 rounded-lg shadow-lg">
            <div className="text-5xl mb-4">🛒</div>
            <h3 className="text-2xl font-semibold mb-3">For Customers</h3>
            <p className="text-gray-600 mb-4">
              Discover and order from local vendors in your neighborhood
            </p>
            <ul className="text-left text-gray-600 space-y-2 mb-6">
              <li>✓ Browse local products</li>
              <li>✓ Fast delivery</li>
              <li>✓ Support local businesses</li>
            </ul>
          </div>
          
          <div className="bg-white p-8 rounded-lg shadow-lg">
            <div className="text-5xl mb-4">🏪</div>
            <h3 className="text-2xl font-semibold mb-3">For Vendors</h3>
            <p className="text-gray-600 mb-4">
              Reach more customers and grow your business online
            </p>
            <ul className="text-left text-gray-600 space-y-2 mb-6">
              <li>✓ List your products</li>
              <li>✓ Manage orders easily</li>
              <li>✓ Expand your reach</li>
            </ul>
          </div>
        </div>

        {!isSignedIn && (
          <div className="mt-12">
            <p className="text-lg text-gray-700 mb-4">
              Ready to get started?
            </p>
            <p className="text-sm text-gray-500">
              Click "Sign Up" in the header to create your account
            </p>
          </div>
        )}
      </div>
    </div>
  )
}