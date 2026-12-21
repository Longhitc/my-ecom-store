"use client";

import { useEffect, useRef } from "react";

const SESSION_KEY = "shop_visit_tracked_at";
const TTL_MS = 30 * 60 * 1000; // 30 phút

export default function VisitorTracker() {
  const running = useRef(false);

  useEffect(() => {
    if (running.current) return;
    running.current = true;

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
          const cachedUser = localStorage.getItem("customer_info") || localStorage.getItem("user");
          if (cachedUser) {
            const parsed = JSON.parse(cachedUser);
            customerId = parsed?.id || parsed?.customerId || parsed?.user_id || null;
          }
        } catch {}

        sessionStorage.setItem(SESSION_KEY, String(Date.now()));

        await fetch("/api/admin/track-visit", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ clientUuid: uuid, customerId }),
          keepalive: true,
        });
      } catch (err) {
        console.error("Lỗi ghi nhận lượt truy cập:", err);
      }
    }, 1500);

    return () => window.clearTimeout(timer);
  }, []);

  return null;
}