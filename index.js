const EVENTS = [
  ["11:00", "บุกคลังอาวุธ - แก๊ง"],
  ["11:20", "โดรนส่งของ (หายาก)"],
  ["12:00", "ปล้นท่าเรือ"],
  ["12:20", "บุกปล้นตู้เอทีเอ็ม"],
  ["13:00", "บุกคลังอาวุธ - แก๊ง"],
  ["13:20", "ฉกรถ"],
  ["14:00", "ปล้นท่าเรือ"],
  ["14:20", "โดรนส่งของ (อีปิก)"],
  ["14:40", "บุกปล้นตู้เอทีเอ็ม"],
  ["15:00", "บุกคลังอาวุธ - แก๊ง"],
  ["16:00", "ปล้นท่าเรือ"],
  ["16:20", "บุกปล้นตู้เอทีเอ็ม"],
  ["17:00", "บุกคลังอาวุธ - แก๊ง"],
  ["18:00", "ปล้นท่าเรือ"],
  ["18:20", "โดรนส่งของ (อีปิก)"],
  ["19:00", "บุกคลังอาวุธ - แก๊ง"],
  ["19:00", "กิจกรรมตกปลา"],
  ["20:00", "ปล้นท่าเรือ"],
  ["20:20", "โดรนส่งของ (ตำนาน)"],
  ["21:00", "บุกคลังอาวุธ - แก๊ง"],
  ["22:00", "ปล้นท่าเรือ"],
  ["22:20", "โดรนส่งของ (ตำนาน)"],
  ["23:20", "โดรนส่งของ (หายาก)"]
];

const BIG_FISHING_SUNDAY = { time: "19:00", name: "ตกปลาตัวใหญ่ - ท่าเรือซานตาโมนิกา" };
const SERVER_SHIFT_MINUTES = 0;

function timeToMinutes(hhmm) {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

function minutesToHHMM(total) {
  const norm = ((total % 1440) + 1440) % 1440;
  const h = String(Math.floor(norm / 60)).padStart(2, "0");
  const m = String(norm % 60).padStart(2, "0");
  return `${h}:${m}`;
}

function isFishingEvent(name) {
  return name.includes("ตกปลา");
}

function isCarTheftEvent(name) {
  return name.includes("ฉกรถ") || name.includes("ขโมยรถ");
}

function getAllowedOffsets(name) {
  if (isFishingEvent(name)) return [5];
  if (isCarTheftEvent(name)) return [0];
  return [10, 5, 1];
}

async function sendDiscordMessage(webhookUrl, content, title) {
  const payload = {
    content,
    embeds: [{ title, description: content, color: 0x3498db }]
  };
  const res = await fetch(webhookUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
  if (!res.ok) {
    throw new Error(`Discord webhook failed: ${res.status}`);
  }
}

function getBangkokParts(date = new Date()) {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Bangkok",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    weekday: "short",
    hour12: false
  });
  const parts = Object.fromEntries(
    formatter.formatToParts(date)
      .filter(p => p.type !== "literal")
      .map(p => [p.type, p.value])
  );
  const hh = parts.hour === "24" ? "00" : parts.hour;
  return {
    yyyy: parts.year,
    mm: parts.month,
    dd: parts.day,
    hh,
    min: parts.minute,
    weekday: parts.weekday,
    totalMinutes: Number(hh) * 60 + Number(parts.minute)
  };
}

function formatFooter(bkk) {
  return `SLIDEON BOT • ${bkk.yyyy}-${bkk.mm}-${bkk.dd}|${bkk.hh}:${bkk.min}|X | วันนี้ เวลา ${bkk.hh}:${bkk.min}`;
}

function getTodayEvents(bkk) {
  const list = EVENTS.map(([t, name]) => [minutesToHHMM(timeToMinutes(t) + SERVER_SHIFT_MINUTES), name]);
  if (bkk.weekday === "Sun") {
    list.push([minutesToHHMM(timeToMinutes(BIG_FISHING_SUNDAY.time) + SERVER_SHIFT_MINUTES), BIG_FISHING_SUNDAY.name]);
  }
  return list.sort((a, b) => timeToMinutes(a[0]) - timeToMinutes(b[0]));
}

export default {
  async fetch(request, env, ctx) {
    if (!env.DISCORD_WEBHOOK_URL) {
      return new Response("Missing DISCORD_WEBHOOK_URL", { status: 500 });
    }

    const bkk = getBangkokParts();
    const todayEvents = getTodayEvents(bkk);

    let nextTime = null;
    for (const [eventTime] of todayEvents) {
      if (timeToMinutes(eventTime) > bkk.totalMinutes) {
        nextTime = eventTime;
        break;
      }
    }

    if (!nextTime) return new Response("No more events today", { status: 200 });

    const nextGroup = todayEvents.filter(([t]) => t === nextTime);
    const diff = timeToMinutes(nextTime) - bkk.totalMinutes;
    const names = nextGroup.map(([, name]) => `**${name}**`).join(" + ");

    const content =
      `🤖 ระบบบอทพร้อมทำงาน\n` +
      `⏰ กิจกรรมถัดไป: ${names}\n` +
      `เหลือเวลาอีก: **${diff} นาที** (เริ่ม ${nextTime} น.)\n\n` +
      formatFooter(bkk);

    await sendDiscordMessage(env.DISCORD_WEBHOOK_URL, content, "🤖 กิจกรรมถัดไป");
    return new Response("Next event notification sent!", { status: 200 });
  },

  async scheduled(event, env, ctx) {
    if (!env.DISCORD_WEBHOOK_URL) return;

    const bkk = getBangkokParts();
    const todayEvents = getTodayEvents(bkk);
    const tasks = [];

    for (let i = 0; i < todayEvents.length; i++) {
      const [eventTime, eventName] = todayEvents[i];
      const eventMin = timeToMinutes(eventTime);
      const diff = eventMin - bkk.totalMinutes;

      if (!getAllowedOffsets(eventName).includes(diff)) continue;

      const nextDiffTime = todayEvents.find(([t]) => timeToMinutes(t) > eventMin);
      const nextText = nextDiffTime ? `${nextDiffTime[0]} น. (${nextDiffTime[1]})` : "จบกิจกรรมวันนี้";

      const header = diff === 0 ? "🚨 เริ่มแล้ว!" : `⏰ อีก ${diff} นาที`;
      const content =
        `${header}\n` +
        `**${eventName}**\n\n` +
        `**เวลาเริ่มกิจกรรม**\n` +
        `**เวลา**\n` +
        `${eventTime} น.\n\n` +
        `ถัดไป: ${nextText}\n` +
        formatFooter(bkk);

      tasks.push(sendDiscordMessage(env.DISCORD_WEBHOOK_URL, content, header));
    }

    if (tasks.length > 0) {
      ctx.waitUntil(Promise.allSettled(tasks));
    }
  }
};