"use client";

import { useEffect } from "react";

const SESSION_KEY = "shop_visit_tracked_at";
const TTL_MS = 30 * 60 * 1000;

export default function VisitorTracker() {
  useEffect(() => {
    let cancelled = false;

    const timer = window.setTimeout(async () => {
      try {
        const lastTracked = Number(sessionStorage.getItem(SESSION_KEY) || "0");
        if (Date.now() - lastTracked < TTL_MS) return;

        let uuid = localStorage.getItem("shop_client_uuid");
        if (!uuid) {
          uuid = "client_" + Math.random().toString(36).slice(2) + Date.now().toString(36);
          localStorage.setItem("shop_client_uuid", uuid);
        }

        document.cookie = `shop_client_uuid=${uuid}; path=/; max-age=31536000; SameSite=Lax`;

        let customerId: string | null = null;
        try {
          const rawUser = localStorage.getItem("customer_info") || localStorage.getItem("user");
          if (rawUser) {
            const parsed = JSON.parse(rawUser);
            customerId = parsed?.id || parsed?.customerId || parsed?.user_id || null;
          }
        } catch {}

        const res = await fetch("/api/admin/track-visit", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          keepalive: true,
          body: JSON.stringify({ clientUuid: uuid, customerId }),
        });

        if (!cancelled && res.ok) {
          sessionStorage.setItem(SESSION_KEY, String(Date.now()));
        }
      } catch (err) {
        console.error("Lỗi ghi nhận lượt truy cập:", err);
      }
    }, 1500);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, []);

  return null;
}