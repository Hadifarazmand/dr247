"use client";

/* ============================================================
   PsychRoomView — اتاق تماس صوتی مشاور و مراجع (view=psych-room)
   با کد روم (CR-XXXXXX) باز می‌شود:
   - مشاور از پنل خودش می‌آید (?view=psych-room&code=CR-XXXX&side=psych)
   - مراجع از صفحهٔ پیگیری با کد PSY خودش به این اتاق می‌آید
   نقش کاربر: اگر side=psych باشد یا نشست روانشناس معتبر داشته باشد → مشاور.
   ============================================================ */

import { useEffect, useMemo, useState } from "react";
import { Loader2, Phone } from "lucide-react";
import { publicFetch } from "@/lib/api-client";
import { PsychCallRoom, type RoomInfo } from "@/components/psych-call-room";
import { useAppNav } from "@/components/app-nav";

export function PsychRoomView({ code, side }: { code: string; side?: string }) {
  const nav = useAppNav();
  const [room, setRoom] = useState<RoomInfo | null>(null);
  const [state, setState] = useState<"loading" | "notfound" | "closed" | "ready">("loading");
  const [role, setRole] = useState<"psychologist" | "patient">("patient");
  const [roleChecked, setRoleChecked] = useState(false);

  /* تشخیص نقش — پارامتر side اولویت دارد؛ بعد نشست روانشناس بررسی می‌شود */
  useEffect(() => {
    const detect = async () => {
      if (side === "psych") {
        setRole("psychologist");
        setRoleChecked(true);
        return;
      }
      try {
        await publicFetch("/api/psych/me");
        setRole("psychologist");
      } catch {
        setRole("patient");
      }
      setRoleChecked(true);
    };
    void detect();
  }, [side]);

  /* وضعیت روم — تا وقتی مشاور روم را نبسته، هر ۶ ثانیه به‌روز می‌شود */
  useEffect(() => {
    if (!code) return;
    let alive = true;
    const load = () =>
      publicFetch<{ room: RoomInfo }>(`/api/counseling-track?room=${encodeURIComponent(code)}`)
        .then((r) => {
          if (!alive) return;
          setRoom(r.room);
          setState(r.room.callStatus === "ended" ? "closed" : "ready");
        })
        .catch(() => alive && setState("notfound"));
    load();
    const t = setInterval(load, 6000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [code]);

  const body = useMemo(() => {
    if (state === "loading" || !roleChecked) {
      return (
        <div className="flex justify-center py-24">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      );
    }
    if (state === "notfound") {
      return (
        <div className="mx-auto max-w-md px-4 py-20 text-center">
          <p className="text-lg font-black">اتاق تماس پیدا نشد</p>
          <p className="mt-2 text-sm leading-7 text-muted-foreground">
            کد اتاق را از صفحهٔ پیگیری دوباره بررسی کنید یا از مشاور بخواهید اتاق را باز کند.
          </p>
        </div>
      );
    }
    if (state === "closed" || room?.callStatus === "ended") {
      return (
        <div className="mx-auto max-w-md px-4 py-16 text-center">
          <span className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-3xl bg-fuchsia-500/15 text-fuchsia-600 dark:text-fuchsia-300">
            <Phone className="h-8 w-8" />
          </span>
          <p className="text-lg font-black">این اتاق تماس بسته شده است</p>
          <p className="mt-2 text-sm leading-7 text-muted-foreground">
            در صورت نیاز، مشاور دوباره اتاق گفت‌وگوی صوتی را باز می‌کند و در صفحهٔ پیگیری به شما اطلاع داده می‌شود.
          </p>
        </div>
      );
    }
    if (!room) return null;
    return (
      <PsychCallRoom
        room={room}
        role={role}
        onEnded={() => setState("closed")}
        onLeave={() => nav.navigate("home")}
      />
    );
  }, [state, room, role, roleChecked, nav]);

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <div className="mb-5 text-center">
        <h1 className="flex items-center justify-center gap-2 text-xl font-black">
          <Phone className="h-5 w-5 text-fuchsia-500" />
          اتاق گفت‌وگوی صوتی مشاوره
        </h1>
        <p className="mt-1.5 text-xs text-muted-foreground" style={{ direction: "ltr" }}>
          {code}
        </p>
      </div>
      {body}
    </div>
  );
}
