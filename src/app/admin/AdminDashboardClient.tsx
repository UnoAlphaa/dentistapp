"use client"

import AdminStats from "@/components/admin/AdminStats"
import DoctorsManagement from "@/components/admin/DoctorsManagement"
import Navbar from "@/components/Navbar"
import { useGetAppointments } from "@/hooks/use-appointments"
import { useGetDoctors } from "@/hooks/use-doctors"
import { useUser } from "@clerk/nextjs"
import { SettingsIcon } from "lucide-react"
import { useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { adminUpdateAppointmentStatus } from "@/lib/actions/appointments"

const AdminDashboardClient = () => {
    const {user} = useUser();
    const {data:doctors=[], isLoading:doctorsLoading} = useGetDoctors();
    const {data:appointments=[], isLoading:appointmentsLoading, isError:appointmentsError} = useGetAppointments();
    const queryClient = useQueryClient();
    const [apptMessage, setApptMessage] = useState<string | null>(null);
    async function updateStatus(id: string, status: "COMPLETED" | "CANCELLED") {
      try {
        await adminUpdateAppointmentStatus(id, status);
        setApptMessage(`Appointment marked ${status.toLowerCase()}.`);
        queryClient.invalidateQueries({ queryKey: ["getAppointments"] });
      } catch (e) {
        setApptMessage(e instanceof Error ? e.message : "Could not update appointment");
      }
    }

    // calculate stats from real data
   const stats = {
    totalDoctors: doctors.length,
    activeDoctors: doctors.filter((doc: (typeof doctors)[number]) => doc.isActive).length,
    totalAppointments: appointments.length,
    completedAppointments: appointments.filter((app: (typeof appointments)[number]) => app.status === "COMPLETED").length,
   };

    if (doctorsLoading || appointmentsLoading) return <LoadingUI />;
  return (
    <div className="min-h-screen bg-background max-w-7xl mx-auto">
        <Navbar />

        <div className="max-w-7xl mx-auto px-6 py-8 pt-24">
          {/* Admin WELCOME SECTION */}
          <div className="mb-12 flex items-center justify-between bg-linear-to-br
          from-primary/10 via-primary/5 to-background rounded-3xl p-8 border border-primary/20
          ">

            {/* Left side */}
            <div className="space-y-4">
              <div className="inline-flex items-center gap-2 bg-background/10 rounded-full px-3 py-1 border border-primary/20">
                <div className="w-2 h-2 rounded-full bg-primary animate-pulse"></div>
                <span className="text-sm text-primary font-medium">Admin Dashboard</span>
              </div>
              <div>
                <h1 className="text-4xl font-bold mb-2">
                  Welcome back, {user?.firstName || "Admin"}
                </h1>
                <p className="text-muted-foreground">
                  Manage doctors, oversee appointments, and monitor your dental practice performance
                </p>
              </div>
            </div>

            {/* right side */}
             <div className="hidden lg:block">
            <div className="w-32 h-32 bg-linear-to-br from-primary/20 to-primary/10 rounded-full flex items-center justify-center">
              <SettingsIcon className="w-16 h-16 text-primary" />
            </div>
          </div>
          </div>
        </div>

        {/* stats render */}
        <AdminStats
        totalDoctors={stats.totalDoctors}
        activeDoctors={stats.activeDoctors}
        totalAppointments={stats.totalAppointments}
        completedAppointments={stats.completedAppointments}
        />

        <section className="max-w-7xl mx-auto px-6 pb-10">
          <h2 className="text-2xl font-bold mb-4">All appointments</h2>
          {apptMessage ? <p className="mb-4 text-sm text-primary">{apptMessage}</p> : null}
          {appointmentsError ? (
            <p className="rounded-2xl border border-primary/30 bg-primary/10 p-4 text-sm">
              Appointments could not be loaded from the database. Check DATABASE_URL in Vercel,
              and run the CANCELLED-status migration in prisma/migrations/20261229_add_cancelled_status.
            </p>
          ) : appointments.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-border p-8 text-center text-muted-foreground">
              No appointments in the database yet. Patient bookings will appear here.
            </p>
          ) : (
            <div className="space-y-3">
              {appointments.map((app) => (
                <div key={app.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border/60 bg-card p-4">
                  <div>
                    <p className="font-semibold">{app.reason || "Appointment"} — {app.doctor.name}</p>
                    <p className="text-sm text-muted-foreground">
                      {new Date(app.date).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" })} · {app.time}
                      {" · "}{[app.user.firstName, app.user.lastName].filter(Boolean).join(" ") || app.user.email}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-primary/15 px-2.5 py-1 text-xs font-medium text-primary">{app.status}</span>
                    {app.status === "CONFIRMED" ? (
                      <>
                        <button type="button" onClick={() => updateStatus(app.id, "COMPLETED")}
                          className="rounded-lg bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground">Complete</button>
                        <button type="button" onClick={() => updateStatus(app.id, "CANCELLED")}
                          className="rounded-lg border border-border px-3 py-1.5 text-sm text-red-400">Cancel</button>
                      </>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <DoctorsManagement />

    </div>
  )
}

export default AdminDashboardClient;


function LoadingUI() {
  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <div className="max-w-7xl mx-auto px-6 py-8 pt-24">
        <div className="flex items-center justify-center h-96">
          <div className="text-center">
            <div className="w-16 h-16 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4" />
            <p className="text-muted-foreground">Loading dashboard...</p>
          </div>
        </div>
      </div>
    </div>
  );
}