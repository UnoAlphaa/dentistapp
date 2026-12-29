import Cta from '@/components/landing/Cta'
import Footer from '@/components/landing/Footer'
import Header from '@/components/landing/Header'
import Hero from '@/components/landing/Hero'
import HowItWorks from '@/components/landing/HowItWorks'
import PricingSection from '@/components/landing/PricingSection'
import WhatToAsk from '@/components/landing/WhatToAsk'
import { currentUser } from '@clerk/nextjs/server'
import { redirect } from 'next/navigation'
import React from 'react'

const page = async() => {
  // Demo mode: currentUser() throws without Clerk keys; show landing page.
  const user = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY
    ? await currentUser()
    : null

  if(user) redirect("/dashboard")
  return (
    <div className='min-h-screen bg-background'>
      <Header/>
      <Hero/>
      <HowItWorks/>
      <WhatToAsk/>
      <PricingSection/>
      <Cta/>
      <Footer/>
    </div>
  )
}

export default page