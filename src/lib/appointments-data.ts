import { prisma } from "./prisma";

export type AppointmentDTO = {
  id: string;
  date: string; // ISO
  time: string;
  duration: number;
  status: "CONFIRMED" | "COMPLETED" | "CANCELLED";
  reason: string | null;
  notes: string | null;
  doctorName: string;
  doctorSpeciality: string | null;
  patientName?: string | null;
  patientEmail?: string | null;
  demo?: boolean;
};

export type DoctorDTO = {
  id: string;
  name: string;
  speciality: string;
  demo?: boolean;
};

export type PortalData = {
  appointments: AppointmentDTO[];
  doctors: DoctorDTO[];
  isDemo: boolean;
  demoReason: string | null;
  isAdmin: boolean;
};

function inDays(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  d.setHours(12, 0, 0, 0);
  return d.toISOString();
}

export const DEMO_DOCTORS: DoctorDTO[] = [
  { id: "demo-dr-amina", name: "Dr. Amina Bello", speciality: "General Dentistry", demo: true },
  { id: "demo-dr-yusuf", name: "Dr. Yusuf Adeyemi", speciality: "Orthodontics", demo: true },
  { id: "demo-dr-ngozi", name: "Dr. Ngozi Okafor", speciality: "Cosmetic Dentistry", demo: true },
];

export function demoAppointments(): AppointmentDTO[] {
  return [
    {
      id: "demo-appt-1", date: inDays(3), time: "10:30", duration: 45,
      status: "CONFIRMED", reason: "Teeth Cleaning", notes: null,
      doctorName: "Dr. Amina Bello", doctorSpeciality: "General Dentistry", demo: true,
    },
    {
      id: "demo-appt-2", date: inDays(10), time: "14:00", duration: 60,
      status: "CONFIRMED", reason: "Regular Checkup", notes: null,
      doctorName: "Dr. Yusuf Adeyemi", doctorSpeciality: "Orthodontics", demo: true,
    },
    {
      id: "demo-appt-3", date: inDays(-14), time: "09:00", duration: 30,
      status: "COMPLETED", reason: "Consultation", notes: null,
      doctorName: "Dr. Ngozi Okafor", doctorSpeciality: "Cosmetic Dentistry", demo: true,
    },
  ];
}

type ClerkLike = {
  id: string;
  firstName: string | null;
  lastName: string | null;
  emailAddresses: { emailAddress: string }[];
  phoneNumbers?: { phoneNumber: string }[];
};

/** Ensure a DB user row exists for this Clerk user; returns db user id. */
export async function ensureDbUser(user: ClerkLike): Promise<string> {
  const email = user.emailAddresses[0]?.emailAddress ?? "";
  const existing = await prisma.user.findUnique({ where: { clerkId: user.id } });
  if (existing) return existing.id;
  const byEmail = email ? await prisma.user.findUnique({ where: { email } }) : null;
  if (byEmail) {
    const updated = await prisma.user.update({
      where: { id: byEmail.id },
      data: { clerkId: user.id },
    });
    return updated.id;
  }
  const created = await prisma.user.create({
    data: {
      clerkId: user.id,
      email,
      firstName: user.firstName,
      lastName: user.lastName,
      phone: user.phoneNumbers?.[0]?.phoneNumber ?? null,
    },
  });
  return created.id;
}

export function isAdminEmail(email: string | null | undefined): boolean {
  const admin = process.env.ADMIN_EMAIL;
  return Boolean(admin && email && email.toLowerCase() === admin.toLowerCase());
}

/**
 * Real data from Prisma when DATABASE_URL is set and reachable.
 * Otherwise clearly-labelled demo/sample data so the UI is never blank.
 * A reachable DB with zero appointments returns a real empty list
 * (empty state), not demo data.
 */
export async function getPortalData(user: ClerkLike): Promise<PortalData> {
  const email = user.emailAddresses[0]?.emailAddress ?? null;
  const isAdmin = isAdminEmail(email);

  if (!process.env.DATABASE_URL) {
    return {
      appointments: demoAppointments(),
      doctors: DEMO_DOCTORS,
      isDemo: true,
      demoReason: "DATABASE_URL is not configured, so sample data is shown.",
      isAdmin,
    };
  }

  try {
    const dbUserId = await ensureDbUser(user);
    const [appointments, doctors] = await Promise.all([
      prisma.appointment.findMany({
        where: { userId: dbUserId },
        include: { doctor: { select: { name: true, speciality: true } } },
        orderBy: [{ date: "asc" }, { time: "asc" }],
      }),
      prisma.doctor.findMany({
        where: { isActive: true },
        select: { id: true, name: true, speciality: true },
        orderBy: { name: "asc" },
      }),
    ]);

    return {
      appointments: appointments.map((a) => ({
        id: a.id,
        date: a.date.toISOString(),
        time: a.time,
        duration: a.duration,
        status: a.status as AppointmentDTO["status"],
        reason: a.reason,
        notes: a.notes,
        doctorName: a.doctor.name,
        doctorSpeciality: a.doctor.speciality,
      })),
      // No doctors seeded yet: offer demo doctors for booking (demo confirmation).
      doctors: doctors.length ? doctors : DEMO_DOCTORS,
      isDemo: false,
      demoReason: doctors.length
        ? null
        : "No doctors in the database yet — booking uses sample doctors until an admin adds real ones.",
      isAdmin,
    };
  } catch (error) {
    console.error("getPortalData: database unavailable, using demo data", error);
    return {
      appointments: demoAppointments(),
      doctors: DEMO_DOCTORS,
      isDemo: true,
      demoReason: "The database could not be reached, so sample data is shown.",
      isAdmin,
    };
  }
}
