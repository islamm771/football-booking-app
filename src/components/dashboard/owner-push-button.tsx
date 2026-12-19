
"use client";

import { useEffect, useState } from "react";

function urlBase64ToUint8Array(base64String: string) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding)
    .replace(/-/g, "+")
    .replace(/_/g, "/");

  const rawData = window.atob(base64);
  return Uint8Array.from(rawData, (char) => char.charCodeAt(0));
}

export default function OwnerPushButton() {
  const [loading, setLoading] = useState(false);
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    async function checkSubscription() {
      try {
        if (!("serviceWorker" in navigator)) return;

        const registration = await navigator.serviceWorker.register("/sw.js");
        const subscription = await registration.pushManager.getSubscription();

        setEnabled(
          Notification.permission === "granted" && !!subscription
        );
      } catch (error) {
        console.error(error);
      }
    }

    checkSubscription();
  }, []);

  async function enableNotifications() {
    try {
      setLoading(true);

      if (!("Notification" in window) || !("serviceWorker" in navigator)) {
        alert("المتصفح لا يدعم الإشعارات.");
        return;
      }

      const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;

      if (!publicKey) {
        alert("مفاتيح الإشعارات غير موجودة.");
        return;
      }

      const permission = await Notification.requestPermission();

      if (permission !== "granted") {
        alert("اسمح بالإشعارات من إعدادات المتصفح.");
        return;
      }

      const registration = await navigator.serviceWorker.register("/sw.js");

      const subscription =
        (await registration.pushManager.getSubscription()) ??
        (await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(publicKey) as BufferSource,
        }));

      const response = await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subscription: subscription.toJSON(),
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "تعذر تفعيل الإشعارات.");
      }

      setEnabled(true);
    } catch (error) {
      console.error(error);
      alert(error instanceof Error ? error.message : "حصل خطأ.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <button
      type="button"
      onClick={enableNotifications}
      disabled={loading || enabled}
      className="rounded-xl border border-white/15 px-4 py-2 text-sm font-bold transition hover:bg-white/5 disabled:opacity-50"
    >
      {loading ? "جاري التفعيل..."
        : enabled
          ? <span>
            <span className="hidden lg:inline">الإشعارات مفعلة ✓</span>
            <span className="lg:hidden">✓</span>
          </span>
          : <span>
            <span className="hidden lg:inline">تفعيل الإشعارات 🔔</span>
            <span className="lg:hidden">🔔</span>
          </span>}
    </button>
  );
}
