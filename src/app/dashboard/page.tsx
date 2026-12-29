export const dynamic = "force-dynamic";

import Navbar from "@/components/Navbar"
import { redirect } from "next/navigation"

function DashboardPage() {
  if (!process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY) redirect("/");
  return (
    <div>
    <Navbar/>
    DashboardPage
    </div>
  )
}

export default DashboardPage