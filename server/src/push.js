// Morning reminder via Web Push. Needs VAPID keys in .env; without them push is disabled
// and the rest of the app works normally.
import cron from 'node-cron';
import webpush from 'web-push';
import { prisma } from './db.js';
import { getNextDay } from './rotation.js';

const { VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT } = process.env;
export const pushEnabled = Boolean(VAPID_PUBLIC_KEY && VAPID_PRIVATE_KEY);

if (pushEnabled) {
  webpush.setVapidDetails(VAPID_SUBJECT || 'mailto:admin@example.com', VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);
}

export async function saveSubscription(sub) {
  return prisma.pushSubscription.upsert({
    where: { endpoint: sub.endpoint },
    update: { p256dh: sub.keys.p256dh, auth: sub.keys.auth },
    create: { endpoint: sub.endpoint, p256dh: sub.keys.p256dh, auth: sub.keys.auth },
  });
}

export async function sendMorningReminder() {
  if (!pushEnabled) return { sent: 0, reason: 'push disabled' };
  const day = await getNextDay();
  const payload = JSON.stringify(
    day.kind === 'REST'
      ? { title: 'Rest day 😴', body: `Day ${day.order}: rest. A light walk is fine.`, url: '/' }
      : {
          title: `Today: ${day.name}`,
          body: `Day ${day.order} · ${day.exercises.filter((e) => !e.isWarmup).length} exercises. Working out today?`,
          url: '/',
        },
  );

  const subs = await prisma.pushSubscription.findMany();
  let sent = 0;
  for (const s of subs) {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload);
      sent++;
    } catch (err) {
      // 404/410: the subscription is gone (app uninstalled, permission revoked).
      if (err.statusCode === 404 || err.statusCode === 410) {
        await prisma.pushSubscription.delete({ where: { id: s.id } });
      } else {
        console.error('Push failed', err.statusCode, err.body);
      }
    }
  }
  return { sent };
}

export function scheduleMorningReminder() {
  if (!pushEnabled) {
    console.log('Push disabled (no VAPID keys). Morning reminder not scheduled.');
    return;
  }
  const expr = process.env.REMINDER_CRON || '30 5 * * *';
  cron.schedule(expr, () => sendMorningReminder().catch(console.error), {
    timezone: process.env.TZ || 'Asia/Kolkata',
  });
  console.log(`Morning reminder scheduled: "${expr}"`);
}
