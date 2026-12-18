
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import type { PushSubscription as WebPushSubscription } from "web-push";
import * as webpush from "web-push";
type PushPayload = {
  title: string;
  body: string;
  url?: string;
  tag?: string;
};

let configured = false;

function configurePush() {
  if (configured) return true;

  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT;

  if (!publicKey || !privateKey || !subject) {
    console.warn("Web Push VAPID keys are not configured.");
    return false;
  }

  webpush.setVapidDetails(subject, publicKey, privateKey);
  configured = true;

  return true;
}

export async function sendPush(
  where: Prisma.PushSubscriptionWhereInput,
  payload: PushPayload,
) {
  if (!configurePush()) return;

  const subscriptions = await prisma.pushSubscription.findMany({
    where,
  });

  await Promise.allSettled(
    subscriptions.map(async (item) => {
      const subscription: WebPushSubscription = {
        endpoint: item.endpoint,
        expirationTime:
          item.expirationTime === null
            ? null
            : Number(item.expirationTime),
        keys: {
          p256dh: item.p256dh,
          auth: item.auth,
        },
      };

      try {
        await webpush.sendNotification(
          subscription,
          JSON.stringify(payload),
        );

        await prisma.pushSubscription.update({
          where: { id: item.id },
          data: { lastUsedAt: new Date() },
        });
      } catch (error) {
        const statusCode = (
          error as { statusCode?: number }
        ).statusCode;

        if (statusCode === 404 || statusCode === 410) {
          await prisma.pushSubscription.deleteMany({
            where: { id: item.id },
          });
          return;
        }

        console.error("Push notification failed:", error);
      }
    }),
  );
}
