const EVENTS = [
  ["11:00", "บุกคลังอาวุธ - แก๊ง"],
  ["11:20", "โดรนส่งของ (ไม่ธรรมดา)"],
  ["12:00", "ปล้นท่าเรือ"],
  ["12:20", "บุกปล้นตู้เอทีเอ็ม"],
  ["13:00", "บุกคลังอาวุธ - แก๊ง"],
  ["14:00", "ปล้นท่าเรือ"],
  ["14:20", "โดรนส่งของ (หายาก)"],
  ["14:40", "บุกปล้นตู้เอทีเอ็ม"],
  ["15:00", "บุกคลังอาวุธ - แก๊ง"],
  ["16:00", "ปล้นท่าเรือ"],
  ["16:25", "บุกปล้นตู้เอทีเอ็ม"],
  ["17:00", "บุกคลังอาวุธ - แก๊ง"],
  ["18:00", "ปล้นท่าเรือ"],
  ["18:20", "โดรนส่งของ (อีปิก)"],
  ["19:00", "บุกคลังอาวุธ - แก๊ง"],
  ["20:00", "ปล้นท่าเรือ"],
  ["20:20", "โดรนส่งของ (หายาก)"],
  ["21:00", "บุกคลังอาวุธ - แก๊ง"],
  ["22:00", "ปล้นท่าเรือ"],
  ["22:20", "โดรนส่งของ (ตำนาน)"],
  ["23:20", "โดรนส่งของ (ไม่ธรรมดา)"]
];

async function sendDiscordMessage(webhookUrl, content, title) {
  const payload = {
    content: content,
    embeds: [{
      title: title,
      description: content,
      color: 0x3498db
    }]
  };
  await fetch(webhookUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
}

function getBangkokTime() {
  const now = new Date();
  const utc = now.getTime() + (now.getTimezoneOffset() * 60000);
  return new Date(utc + (3600000 * 7));
}

function formatFooter(date) {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  const hh = String(date.getHours()).padStart(2, '0');
  const min = String(date.getMinutes()).padStart(2, '0');
  return `SLIDEON BOT • ${yyyy}-${mm}-${dd}|${hh}:${min}|X | วันนี้ เวลา ${hh}:${min}`;
}

export default {
  async fetch(request, env, ctx) {
    if (!env.DISCORD_WEBHOOK_URL) {
      return new Response("Missing DISCORD_WEBHOOK_URL", { status: 500 });
    }
    const testContent = `🤖 ระบบบอทพร้อมทำงาน\n` +
      `⏰ อีก 3 นาที\nชื่อกิจกรรม: บุกคลังอาวุธ - แก๊ง\n\n` +
      `เวลาเริ่มกิจกรรม\nเวลา\n11:00 น.\n\n` +
      formatFooter(getBangkokTime());
    
    await sendDiscordMessage(env.DISCORD_WEBHOOK_URL, testContent, '⏰ แจ้งเตือนกิจกรรม');
    return new Response("Test message sent!", { status: 200 });
  },

  async scheduled(event, env, ctx) {
    if (!env.DISCORD_WEBHOOK_URL) return;

    const now = getBangkokTime();
    const currentTotalMinutes = now.getHours() * 60 + now.getMinutes();

    for (let i = 0; i < EVENTS.length; i++) {
      const [eventTime, eventName] = EVENTS[i];
      const nextEvent = EVENTS[i + 1] ? EVENTS[i + 1][0] : "จบกิจกรรมวันนี้";
      
      const [eventHours, eventMinutes] = eventTime.split(':').map(Number);
      const eventTotalMinutes = eventHours * 60 + eventMinutes;
      const diffMinutes = eventTotalMinutes - currentTotalMinutes;

      if ([10, 5, 4, 3, 2, 1].includes(diffMinutes)) {
        const tagEveryone = [10, 5].includes(diffMinutes) ? '@everyone ' : '';
        const content = `${tagEveryone}⏰ อีก ${diffMinutes} นาที\n` +
          `**${eventName}**\n\n` +
          `**เวลาเริ่มกิจกรรม**\n` +
          `**เวลา**\n` +
          `${eventTime} น.\n\n` +
          `ถัดไป: ${nextEvent}\n` +
          formatFooter(now);

        await sendDiscordMessage(env.DISCORD_WEBHOOK_URL, content, `⏰ อีก ${diffMinutes} นาที`);
      }
    }
  }
};