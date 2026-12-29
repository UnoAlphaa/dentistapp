"use server";

import { currentUser } from "@clerk/nextjs/server";
import { revalidatePath } from "next/cache";
import { prisma } from "../prisma";
import { ensureDbUser, isAdminEmail } from "../appointments-data";

const TIME_SLOTS = [
  "09:00", "09:30", "10:00", "10:30", "11:00", "11:30",
  "14:00", "14:30", "15:00", "15:30", "16:00", "16:30",
];

async function requireUser() {
  if (!process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY) throw new Error("Auth is not configured");
  const user = await currentUser();
  if (!user) throw new Error("You must be signed in");
  return user;
}

function isDemoId(id: string) {
  return id.startsWith("demo-");
}

function revalidatePortal() {
  revalidatePath("/dashboard");
  revalidatePath("/appointments");
  revalidatePath("/admin");
}

/** Admin: all appointments (existing behaviour, now admin-guarded). */
export async function getAppointments() {
  const user = await requireUser();
  const email = user.emailAddresses[0]?.emailAddress;
  if (!isAdminEmail(email)) throw new Error("Admin access required");
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not configured");
  try {
    return await prisma.appointment.findMany({
      include: {
        user: { select: { firstName: true, lastName: true, email: true } },
        doctor: { select: { name: true, imageUrl: true, speciality: true } },
      },
      orderBy: [{ date: "asc" }, { time: "asc" }],
    });
  } catch (error) {
    console.error("Error fetching appointments:", error);
    throw new Error("failed to fetch appointments");
  }
}

export interface BookAppointmentInput {
  doctorId: string;
  doctorName: string;
  date: string;
  time: string;
  reason: string;
  notes?: string;
}

export async function bookAppointment(input: BookAppointmentInput) {
  const user = await requireUser();
  if (!input.doctorId || !input.date || !TIME_SLOTS.includes(input.time)) {
    throw new Error("Pick a doctor, date and a valid time slot");
  }
  const date = new Date(`${input.date}T12:00:00`);
  if (Number.isNaN(date.getTime())) throw new Error("Invalid date");
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  if (date < today) throw new Error("Date cannot be in the past");

  if (!process.env.DATABASE_URL || isDemoId(input.doctorId)) {
    return {
      demo: true as const,
      appointment: {
        id: `demo-appt-${Date.now()}`,
        date: date.toISOString(),
        time: input.time,
        duration: 30,
        status: "CONFIRMED" as const,
        reason: input.reason || "Regular Checkup",
        notes: input.notes || null,
        doctorName: input.doctorName || "Sample Doctor",
        doctorSpeciality: null as string | null,
        demo: true,
      },
    };
  }

  const dbUserId = await ensureDbUser(user);
  const doctor = await prisma.doctor.findUnique({ where: { id: input.doctorId } });
  if (!doctor || !doctor.isActive) throw new Error("Doctor not available");

  const clash = await prisma.appointment.findFirst({
    where: { doctorId: doctor.id, date, time: input.time, status: "CONFIRMED" },
  });
  if (clash) throw new Error("That slot is already booked for this doctor");

  const created = await prisma.appointment.create({
    data: {
      userId: dbUserId,
      doctorId: doctor.id,
      date,
      time: input.time,
      reason: input.reason || "Regular Checkup",
      notes: input.notes || null,
      status: "CONFIRMED",
    },
    include: { doctor: { select: { name: true, speciality: true } } },
  });
  revalidatePortal();
  return {
    demo: false as const,
    appointment: {
      id: created.id,
      date: created.date.toISOString(),
      time: created.time,
      duration: created.duration,
      status: created.status as "CONFIRMED" | "COMPLETED" | "CANCELLED",
      reason: created.reason,
      notes: created.notes,
      doctorName: created.doctor.name,
      doctorSpeciality: created.doctor.speciality as string | null,
      demo: false,
    },
  };
}

async function ownedAppointment(id: string) {
  const user = await requireUser();
  const dbUserId = await ensureDbUser(user);
  const appt = await prisma.appointment.findUnique({ where: { id } });
  if (!appt) throw new Error("Appointment not found");
  const email = user.emailAddresses[0]?.emailAddress;
  if (appt.userId !== dbUserId && !isAdminEmail(email)) {
    throw new Error("Not your appointment");
  }
  return appt;
}

async function setCancelled(id: string) {
  try {
    await prisma.appointment.update({ where: { id }, data: { status: "CANCELLED" } });
  } catch {
    // CANCELLED enum not migrated yet: delete as fallback so cancelling
    // still works. Run prisma/migrations/20261229_add_cancelled_status
    // to keep cancelled history instead.
    await prisma.appointment.delete({ where: { id } });
  }
}

export async function cancelAppointment(id: string) {
  await requireUser();
  if (isDemoId(id) || !process.env.DATABASE_URL) return { demo: true as const };
  await ownedAppointment(id);
  await setCancelled(id);
  revalidatePortal();
  return { demo: false as const };
}

export async function rescheduleAppointment(id: string, dateStr: string, time: string) {
  await requireUser();
  if (!TIME_SLOTS.includes(time)) throw new Error("Pick a valid time slot");
  const date = new Date(`${dateStr}T12:00:00`);
  if (Number.isNaN(date.getTime())) throw new Error("Invalid date");
  if (isDemoId(id) || !process.env.DATABASE_URL) {
    return { demo: true as const, date: date.toISOString(), time };
  }
  const appt = await ownedAppointment(id);
  const clash = await prisma.appointment.findFirst({
    where: { doctorId: appt.doctorId, date, time, status: "CONFIRMED", NOT: { id } },
  });
  if (clash) throw new Error("That slot is already booked for this doctor");
  await prisma.appointment.update({
    where: { id },
    data: { date, time, status: "CONFIRMED" },
  });
  revalidatePortal();
  return { demo: false as const, date: date.toISOString(), time };
}

/** Admin only: mark completed / cancelled / confirmed. */
export async function adminUpdateAppointmentStatus(
  id: string,
  status: "COMPLETED" | "CANCELLED" | "CONFIRMED",
) {
  const user = await requireUser();
  const email = user.emailAddresses[0]?.emailAddress;
  if (!isAdminEmail(email)) throw new Error("Admin access required");
  if (isDemoId(id) || !process.env.DATABASE_URL) return { demo: true as const };
  if (status === "CANCELLED") {
    await setCancelled(id);
  } else {
    await prisma.appointment.update({ where: { id }, data: { status } });
  }
  revalidatePortal();
  return { demo: false as const };
}
