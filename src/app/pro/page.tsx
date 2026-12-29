export const dynamic = "force-dynamic";

import Navbar from "@/components/Navbar";
import { PricingTable } from "@clerk/nextjs";
import { auth, currentUser } from "@clerk/nextjs/server"
import { CrownIcon } from "lucide-react";
import { redirect } from "next/navigation";

const ProPage = async () => {
    const user = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY ? await currentUser() : null;

    if(!user) redirect('/');

  return (
    <>
        <Navbar/>
        <div className="max-w-7xl mx-auto px-6 py-8 pt-24">
            <div className="mb-12 overflow-hidden">
                <div className="flex items-center justify-between p-8 bg-linear-to-br 
                from-primary/10 to-background border border-primary/20 rounded-3xl">
                <div className="space-y-4">
                    <div className="inline-flex items-center gap-2 bg-primary/10 rounded-full px-3 py-1 border border-primary/20">
                    <div className="w-2 h-2 rounded-full bg-primary animate-pulse"></div>
                    <span className="">Upgrade to Pro</span>
                    </div>

                    <div>
                        <h1 className="text-4xl font-bold mb-2">Unlock Premium AI Dental</h1>
                        <p>Get unlimited AI consultation, advanced features, and priorityt support to
                            take your dental health to the next level.
                        </p>
                    </div>
                </div>

                <div className="hidden lg:block">
                    <div className="w-32 h-32 bg-linear-to-br from-primary/20 to-primary/10 rounded-full flex items-center justify-center">
                    <CrownIcon className="w-16 h-16 text-primary" />
                    </div>
                </div>

                </div>
            </div>

            {/* Pricing section */}
            <div className="space-y-8">
                <div className="text-center space-y-4">
                    <h2 className="text-3xl font-bold">Choose Your Plan</h2>
                    <p className="max-w-2xl mx-auto text-muted-foreground">
                        Select the perfect plan for your dental care needs. All plans include secure access and bank-level encryption.
                    </p>
                </div>

                <PricingTable />
            </div>
        </div>
    </>
  )
}

export default ProPage