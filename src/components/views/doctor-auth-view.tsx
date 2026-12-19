"use client";

import Image from "next/image";
import { useState } from "react";
import { motion } from "framer-motion";
import {
  BrainCircuit,
  FileCheck2,
  KeyRound,
  Loader2,
  LogIn,
  ShieldCheck,
  Stethoscope,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAppNav } from "@/components/app-nav";
import { postJSON } from "@/lib/api-client";
import { toast } from "sonner";
import type { PublicDoctor } from "@/lib/types";

const BENEFITS = [
  { icon: FileCheck2, text: "پرونده آماده با شرح‌حال کامل، پیش از دیدار بیمار" },
  { icon: BrainCircuit, text: "جمع‌بندی هوشمند AI: شک‌های تشخیصی و اقدامات پیشنهادی" },
  { icon: ShieldCheck, text: "کنترل شیفت: بیماران درمانگاه فقط برای پزشکِ در شیفت" },
];

/**
 * Doctor login gate — rendered fully standalone (no site header/footer).
 * Doctors do NOT register themselves; the system admin pre-registers them
 * in the database and hands over the username & password.
 */
export function DoctorAuthView() {
  const nav = useAppNav();

  const [loginUsername, setLoginUsername] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loggingIn, setLoggingIn] = useState(false);

  const login = async () => {
    if (!loginUsername.trim() || !loginPassword) return;
    setLoggingIn(true);
    try {
      await postJSON<{ doctor: PublicDoctor }>("/api/doctor/login", {
        username: loginUsername,
        password: loginPassword,
      });
      toast.success("خوش آمدید!");
      nav.navigate("doctor-dashboard");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "خطا در ورود");
    } finally {
      setLoggingIn(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-1 items-center justify-center bg-gradient-to-br from-teal-950/10 via-background to-emerald-950/10 px-4 py-10">
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="grid w-full max-w-4xl overflow-hidden rounded-[2rem] border bg-card shadow-2xl lg:grid-cols-2"
      >
        {/* side panel */}
        <div className="relative hidden flex-col justify-between lg:flex">
          <Image
            src="/images/doctor-portal.png"
            alt="پزشک در حال مشاهده داشبورد پرونده‌های هوشمند"
            width={1024}
            height={1024}
            priority
            className="absolute inset-0 h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-teal-950/95 via-teal-900/60 to-teal-900/20" aria-hidden />
          <div className="relative p-8 text-white">
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/15 backdrop-blur">
              <Stethoscope className="h-8 w-8" />
            </span>
          </div>
          <div className="relative space-y-4 p-8 text-white">
            <h2 className="text-2xl font-black leading-relaxed">پنل پزشکان دکتر ۲۴۷</h2>
            {BENEFITS.map((b) => (
              <p key={b.text} className="flex items-start gap-2.5 text-sm leading-7 text-white/90">
                <b.icon className="mt-1 h-5 w-5 shrink-0 text-emerald-300" />
                {b.text}
              </p>
            ))}
          </div>
        </div>

        {/* login form only */}
        <div className="flex flex-col justify-center p-6 sm:p-10">
          <div className="mb-7 text-center lg:text-right">
            <h1 className="text-2xl font-black">درگاه ورود پزشکان</h1>
            <p className="mt-2 text-sm leading-7 text-muted-foreground">
              حساب شما از پیش توسط مدیریت سیستم ایجاد شده است؛ با نام کاربری و رمز عبوری
              که دریافت کرده‌اید وارد شوید.
            </p>
          </div>

          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="login-username">نام کاربری</Label>
              <Input
                id="login-username"
                value={loginUsername}
                onChange={(e) => setLoginUsername(e.target.value)}
                placeholder="نام کاربری شما"
                className="h-11 rounded-xl"
                style={{ direction: "ltr" }}
                autoComplete="username"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="login-password">رمز عبور</Label>
              <Input
                id="login-password"
                type="password"
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && void login()}
                placeholder="••••••"
                className="h-11 rounded-xl"
                style={{ direction: "ltr" }}
                autoComplete="current-password"
              />
            </div>

            <Button
              onClick={login}
              disabled={loggingIn || !loginUsername.trim() || !loginPassword}
              className="btn-med h-12 w-full rounded-xl text-base"
            >
              {loggingIn ? <Loader2 className="h-5 w-5 animate-spin" /> : <KeyRound className="h-5 w-5" />}
              ورود به داشبورد
            </Button>
          </div>

          <p className="mt-6 flex items-center justify-center gap-2 rounded-xl border border-dashed border-primary/30 bg-primary/5 p-3 text-center text-xs leading-6 text-muted-foreground">
            <ShieldCheck className="h-4 w-4 shrink-0 text-primary" />
            رمز عبور خود را فقط از مدیریت سیستم دریافت کنید.
          </p>
        </div>
      </motion.div>
    </div>
  );
}
