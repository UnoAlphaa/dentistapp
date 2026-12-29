export const dynamic = "force-dynamic";

import Navbar from "@/components/Navbar";
import PatientPortal from "@/components/appointments/PatientPortal";
import { getPortalData } from "@/lib/appointments-data";
import { currentUser } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";

export default async function AppointmentsPage() {
  if (!process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY) redirect("/");
  const user = await currentUser();
  if (!user) redirect("/");
  const data = await getPortalData(user);
  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <PatientPortal
        mode="appointments"
        initialAppointments={data.appointments}
        doctors={data.doctors}
        isDemo={data.isDemo}
        demoReason={data.demoReason}
        isAdmin={data.isAdmin}
        userName={user.firstName || "there"}
      />
    </div>
  );
}
