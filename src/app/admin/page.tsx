export const dynamic = "force-dynamic";

import { currentUser } from '@clerk/nextjs/server'
import { redirect } from 'next/navigation'
import React from 'react'
import AdminDashboardClient from './AdminDashboardClient'

const AdminPage = async() => {
    const user = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY ? await currentUser() : null

    //if user is not logged in redirect to homePage
    if(!user) redirect("/")
     
    const adminEmail = process.env.ADMIN_EMAIL
    const userEmail = user.emailAddresses[0]?.emailAddress;

    //if user is not an Admin take user to dashboard page
    if(!adminEmail || userEmail !== adminEmail) redirect("/dashboard")
  return (
    <AdminDashboardClient />
  )
}

export default AdminPage