import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { ClerkProvider } from '@clerk/nextjs'
import "./globals.css";
import UserSync from "@/components/UserSync";
import TanStackProvider from "@/components/providers/TanstackProvider";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "DentistApp - AI Dentist Assistant",
  description: "Get Instant Advice with our AI assistant through voice calls.",
};

// Demo mode: ClerkProvider throws without a publishable key, which would
// blank the whole site. Render without auth until keys are configured.
const hasClerk = Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY);

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const body = (
    <html lang="en">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased dark`}
      >
        {hasClerk ? <UserSync /> : null}
        {children}
      </body>
    </html>
  );

  return (
    <TanStackProvider>
      {hasClerk ? (
        <ClerkProvider
          appearance={{
            variables: {
              colorPrimary: "#e78a53",
              colorBackground: "#f3f4f6",
              colorText: "#111827",
              colorTextSecondary: "#6b7280",
              colorInputBackground: "#f3f4f6",
            },
          }}
        >
          {body}
        </ClerkProvider>
      ) : (
        body
      )}
    </TanStackProvider>
  );
}
