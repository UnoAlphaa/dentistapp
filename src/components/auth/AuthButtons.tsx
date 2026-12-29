import { SignInButton, SignUpButton } from "@clerk/nextjs";
import type { ReactNode } from "react";

// Demo mode: without a Clerk publishable key the landing page should still
// render (portfolio visitors), with plain buttons instead of auth modals.
const hasClerk = Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY);

export function MaybeSignUpButton({ children }: { children: ReactNode }) {
  if (!hasClerk) return <>{children}</>;
  return <SignUpButton mode="modal">{children}</SignUpButton>;
}

export function MaybeSignInButton({ children }: { children: ReactNode }) {
  if (!hasClerk) return <>{children}</>;
  return <SignInButton mode="modal">{children}</SignInButton>;
}
