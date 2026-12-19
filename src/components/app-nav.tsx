"use client";

import { createContext, useContext } from "react";

export type ViewKey =
  | "home"
  | "about"
  | "triage"
  | "bmi"
  | "articles"
  | "tips"
  | "lab"
  | "symptom-guide"
  | "home-services"
  | "nursing"
  | "partner"
  | "counseling"
  | "documents"
  | "breathing"
  | "doctors"
  | "online-visit"
  | "specialty-doctors"
  | "med-order"
  | "feedback"
  | "track"
  | "account"
  | "consent"
  | "verify-doc"
  | "visit-room"
  | "doctor-auth"
  | "doctor-dashboard"
  | "admin"
  | "accountant"
  | "psych-dashboard"
  | "psych-room";

export interface AppNav {
  current: ViewKey;
  params: Record<string, string>;
  navigate: (view: ViewKey, params?: Record<string, string>) => void;
}

export const AppNavContext = createContext<AppNav | null>(null);

export function useAppNav(): AppNav {
  const ctx = useContext(AppNavContext);
  if (!ctx) throw new Error("useAppNav must be used inside Dr247App");
  return ctx;
}
