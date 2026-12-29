"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import {
  CalendarIcon, CheckCircle2Icon, ClockIcon, MicIcon, PlusIcon,
  ShieldIcon, SparklesIcon, XCircleIcon,
} from "lucide-react";
import type { AppointmentDTO, DoctorDTO } from "@/lib/appointments-data";
import {
  bookAppointment, cancelAppointment, rescheduleAppointment,
} from "@/lib/actions/appointments";
import { APPOINTMENT_TYPES, getAvailableTimeSlots } from "@/lib/utils";

const SLOTS = getAvailableTimeSlots();

function fmtDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-GB", {
    weekday: "short", day: "numeric", month: "short", year: "numeric",
  });
}
function isUpcoming(a: AppointmentDTO) {
  if (a.status !== "CONFIRMED") return false;
  const end = new Date(a.date);
  end.setHours(23, 59, 59, 999);
  return end.getTime() >= Date.now();
}
function todayStr() {
  return new Date().toISOString().split("T")[0];
}

export default function PatientPortal({
  mode, initialAppointments, doctors, isDemo, demoReason, isAdmin, userName,
}: {
  mode: "dashboard" | "appointments";
  initialAppointments: AppointmentDTO[];
  doctors: DoctorDTO[];
  isDemo: boolean;
  demoReason: string | null;
  isAdmin: boolean;
  userName: string;
}) {
  const [appointments, setAppointments] = useState(initialAppointments);
  const [showBook, setShowBook] = useState(mode === "appointments" && initialAppointments.length === 0);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const [doctorId, setDoctorId] = useState(doctors[0]?.id ?? "");
  const [date, setDate] = useState(todayStr());
  const [time, setTime] = useState(SLOTS[3] ?? "10:30");
  const [reason, setReason] = useState(APPOINTMENT_TYPES[0]?.name ?? "Regular Checkup");
  const [notes, setNotes] = useState("");

  const [rescheduling, setRescheduling] = useState<string | null>(null);
  const [rDate, setRDate] = useState(todayStr());
  const [rTime, setRTime] = useState(SLOTS[3] ?? "10:30");

  const upcoming = useMemo(
    () => appointments.filter(isUpcoming).sort((a, b) => a.date.localeCompare(b.date)),
    [appointments],
  );
  const past = useMemo(
    () => appointments.filter((a) => !isUpcoming(a)).sort((a, b) => b.date.localeCompare(a.date)),
    [appointments],
  );
  const completed = appointments.filter((a) => a.status === "COMPLETED").length;
  const next = upcoming[0];

  function run(fn: () => Promise<void>) {
    setError(null); setMessage(null);
    startTransition(async () => {
      try { await fn(); } catch (e) {
        setError(e instanceof Error ? e.message : "Something went wrong");
      }
    });
  }

  function onBook() {
    const doctor = doctors.find((d) => d.id === doctorId);
    run(async () => {
      const res = await bookAppointment({
        doctorId, doctorName: doctor?.name ?? "Doctor", date, time, reason, notes,
      });
      setAppointments((prev) => [...prev, res.appointment as AppointmentDTO]);
      setShowBook(false);
      setMessage(
        res.demo
          ? `Demo booking confirmed: ${reason} with ${res.appointment.doctorName} on ${fmtDate(res.appointment.date)} at ${time}. Add DATABASE_URL + real doctors to save bookings for real.`
          : `Booked: ${reason} with ${res.appointment.doctorName} on ${fmtDate(res.appointment.date)} at ${time}.`,
      );
    });
  }

  function onCancel(a: AppointmentDTO) {
    run(async () => {
      const res = await cancelAppointment(a.id);
      setAppointments((prev) =>
        prev.map((p) => (p.id === a.id ? { ...p, status: "CANCELLED" as const } : p)),
      );
      setMessage(res.demo ? "Demo appointment cancelled." : "Appointment cancelled.");
    });
  }

  function onReschedule(a: AppointmentDTO) {
    run(async () => {
      const res = await rescheduleAppointment(a.id, rDate, rTime);
      setAppointments((prev) =>
        prev.map((p) =>
          p.id === a.id ? { ...p, date: res.date, time: res.time, status: "CONFIRMED" as const } : p,
        ),
      );
      setRescheduling(null);
      setMessage(res.demo ? "Demo appointment rescheduled." : "Appointment rescheduled.");
    });
  }

  const inputCls =
    "w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm text-foreground outline-none focus:border-primary";
  const labelCls = "text-xs font-medium uppercase tracking-wide text-muted-foreground";

  function AppointmentRow({ a }: { a: AppointmentDTO }) {
    return (
      <div className="rounded-2xl border border-border/60 bg-card p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="font-semibold text-foreground">
              {a.reason || "Appointment"} — {a.doctorName}
              {a.demo ? <span className="ml-2 rounded-full bg-primary/15 px-2 py-0.5 text-[11px] font-medium text-primary">Sample</span> : null}
            </p>
            <p className="mt-1 flex items-center gap-2 text-sm text-muted-foreground">
              <CalendarIcon className="h-4 w-4" /> {fmtDate(a.date)}
              <ClockIcon className="ml-2 h-4 w-4" /> {a.time} · {a.duration} min
              {a.doctorSpeciality ? <span>· {a.doctorSpeciality}</span> : null}
            </p>
            {a.notes ? <p className="mt-1 text-sm text-muted-foreground">{a.notes}</p> : null}
          </div>
          <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${
            a.status === "CONFIRMED" ? "bg-primary/15 text-primary"
            : a.status === "COMPLETED" ? "bg-emerald-500/15 text-emerald-400"
            : "bg-red-500/15 text-red-400"}`}>
            {a.status}
          </span>
        </div>

        {isUpcoming(a) && rescheduling !== a.id ? (
          <div className="mt-3 flex gap-2">
            <button type="button" disabled={pending}
              onClick={() => { setRescheduling(a.id); setRDate(a.date.split("T")[0]); setRTime(a.time); }}
              className="rounded-lg border border-border px-3 py-1.5 text-sm hover:border-primary disabled:opacity-50">
              Reschedule
            </button>
            <button type="button" disabled={pending} onClick={() => onCancel(a)}
              className="rounded-lg border border-border px-3 py-1.5 text-sm text-red-400 hover:border-red-400 disabled:opacity-50">
              Cancel
            </button>
          </div>
        ) : null}

        {rescheduling === a.id ? (
          <div className="mt-3 flex flex-wrap items-end gap-2">
            <div>
              <label className={labelCls} htmlFor={`rdate-${a.id}`}>New date</label>
              <input id={`rdate-${a.id}`} type="date" min={todayStr()} value={rDate}
                onChange={(e) => setRDate(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className={labelCls} htmlFor={`rtime-${a.id}`}>New time</label>
              <select id={`rtime-${a.id}`} value={rTime} onChange={(e) => setRTime(e.target.value)} className={inputCls}>
                {SLOTS.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <button type="button" disabled={pending} onClick={() => onReschedule(a)}
              className="rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground disabled:opacity-50">
              Save
            </button>
            <button type="button" onClick={() => setRescheduling(null)}
              className="rounded-lg border border-border px-4 py-2.5 text-sm">Back</button>
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-6 pb-16 pt-24">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-primary/20 bg-linear-to-br from-primary/10 via-primary/5 to-background p-8">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 rounded-full border border-primary/20 px-3 py-1">
            <span className="h-2 w-2 animate-pulse rounded-full bg-primary" />
            <span className="text-sm font-medium text-primary">DentWise {mode === "dashboard" ? "Dashboard" : "Appointments"}</span>
          </div>
          <h1 className="text-4xl font-bold">
            {mode === "dashboard" ? `Welcome back, ${userName}` : "Your appointments"}
          </h1>
          <p className="text-muted-foreground">
            {mode === "dashboard"
              ? "Your next visit, bookings and voice assistant in one place."
              : "Book, reschedule or cancel your dental appointments."}
          </p>
        </div>
        <div className="flex gap-2">
          {isAdmin ? (
            <Link href="/admin" className="inline-flex items-center gap-2 rounded-xl border border-primary/40 px-4 py-2.5 text-sm font-medium text-primary">
              <ShieldIcon className="h-4 w-4" /> Admin
            </Link>
          ) : null}
          <button type="button" onClick={() => setShowBook((v) => !v)}
            className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground">
            <PlusIcon className="h-4 w-4" /> Book Appointment
          </button>
        </div>
      </div>

      {isDemo || demoReason ? (
        <div className="mb-6 flex items-start gap-2 rounded-2xl border border-primary/30 bg-primary/10 p-4 text-sm">
          <SparklesIcon className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
          <p><strong>Demo / sample data.</strong> {demoReason ?? "Sample appointments are shown."} Bookings made here are demo confirmations until the database is connected.</p>
        </div>
      ) : null}
      {message ? (
        <div className="mb-6 flex items-start gap-2 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm">
          <CheckCircle2Icon className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" /><p>{message}</p>
        </div>
      ) : null}
      {error ? (
        <div className="mb-6 flex items-start gap-2 rounded-2xl border border-red-500/30 bg-red-500/10 p-4 text-sm">
          <XCircleIcon className="mt-0.5 h-4 w-4 shrink-0 text-red-400" /><p>{error}</p>
        </div>
      ) : null}

      {mode === "dashboard" ? (
        <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-border/60 bg-card p-5">
            <p className={labelCls}>Next appointment</p>
            {next ? (
              <><p className="mt-2 font-semibold">{fmtDate(next.date)} · {next.time}</p>
              <p className="text-sm text-muted-foreground">{next.doctorName} · {next.reason}</p></>
            ) : <p className="mt-2 text-sm text-muted-foreground">None booked yet</p>}
          </div>
          <div className="rounded-2xl border border-border/60 bg-card p-5">
            <p className={labelCls}>Upcoming</p>
            <p className="mt-2 text-3xl font-bold">{upcoming.length}</p>
            <p className="text-sm text-muted-foreground">appointments</p>
          </div>
          <div className="rounded-2xl border border-border/60 bg-card p-5">
            <p className={labelCls}>Completed</p>
            <p className="mt-2 text-3xl font-bold">{completed}</p>
            <p className="text-sm text-muted-foreground">visits</p>
          </div>
          <Link href="/voice" className="rounded-2xl border border-primary/30 bg-primary/10 p-5 transition hover:border-primary">
            <p className={labelCls}>Voice assistant</p>
            <p className="mt-2 flex items-center gap-2 font-semibold"><MicIcon className="h-5 w-5 text-primary" /> Talk to DentAI</p>
            <p className="text-sm text-muted-foreground">Ask questions, get guidance by voice</p>
          </Link>
        </div>
      ) : null}

      {showBook ? (
        <section className="mb-8 rounded-3xl border border-border/60 bg-card p-6">
          <h2 className="mb-1 text-xl font-bold">Book an appointment</h2>
          <p className="mb-5 text-sm text-muted-foreground">Pick a doctor, date and time, tell us the reason, then confirm.</p>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className={labelCls} htmlFor="book-doctor">1 · Doctor</label>
              <select id="book-doctor" value={doctorId} onChange={(e) => setDoctorId(e.target.value)} className={inputCls}>
                {doctors.map((d) => (
                  <option key={d.id} value={d.id}>{d.name} — {d.speciality}{d.demo ? " (sample)" : ""}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls} htmlFor="book-date">2 · Date</label>
              <input id="book-date" type="date" min={todayStr()} value={date}
                onChange={(e) => setDate(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className={labelCls} htmlFor="book-time">3 · Time</label>
              <select id="book-time" value={time} onChange={(e) => setTime(e.target.value)} className={inputCls}>
                {SLOTS.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label className={labelCls} htmlFor="book-reason">4 · Reason</label>
              <select id="book-reason" value={reason} onChange={(e) => setReason(e.target.value)} className={inputCls}>
                {APPOINTMENT_TYPES.map((t) => <option key={t.id} value={t.name}>{t.name} · {t.duration}</option>)}
              </select>
            </div>
          </div>
          <div className="mt-4">
            <label className={labelCls} htmlFor="book-notes">Notes (optional)</label>
            <input id="book-notes" value={notes} onChange={(e) => setNotes(e.target.value)}
              placeholder="Anything the doctor should know?" className={inputCls} />
          </div>
          <button type="button" disabled={pending || !doctorId} onClick={onBook}
            className="mt-5 rounded-xl bg-primary px-6 py-3 font-medium text-primary-foreground disabled:opacity-50">
            {pending ? "Booking…" : "Confirm booking"}
          </button>
        </section>
      ) : null}

      <section className="space-y-3">
        <h2 className="text-xl font-bold">Upcoming appointments</h2>
        {upcoming.length ? upcoming.map((a) => <AppointmentRow key={a.id} a={a} />) : (
          <div className="rounded-3xl border border-dashed border-border p-10 text-center">
            <CalendarIcon className="mx-auto mb-3 h-10 w-10 text-primary" />
            <p className="font-semibold">No appointments yet</p>
            <p className="mb-4 text-sm text-muted-foreground">Book your first visit and it will show up here.</p>
            <button type="button" onClick={() => setShowBook(true)}
              className="rounded-xl bg-primary px-5 py-2.5 font-medium text-primary-foreground">
              Book your first appointment
            </button>
          </div>
        )}
      </section>

      {past.length ? (
        <section className="mt-10 space-y-3">
          <h2 className="text-xl font-bold">Past &amp; cancelled</h2>
          {past.map((a) => <AppointmentRow key={a.id} a={a} />)}
        </section>
      ) : null}
    </div>
  );
}
