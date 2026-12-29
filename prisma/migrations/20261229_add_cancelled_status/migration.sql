-- Add CANCELLED to AppointmentStatus so cancelled appointments keep history.
-- Run against the production database (Supabase SQL editor or `prisma migrate deploy`):
ALTER TYPE "AppointmentStatus" ADD VALUE IF NOT EXISTS 'CANCELLED';
