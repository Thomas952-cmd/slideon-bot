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

async function sendDiscordMessage(webhookUrl, content, embed) {
  const payload = {
    content: content,
    embeds: embed ? [embed] : undefined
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

export default {
  async scheduled(event, env, ctx) {
    const now = getBangkokTime();
    const currentTotalMinutes = now.getHours() * 60 + now.getMinutes();

    for (const [eventTime, eventName] of EVENTS) {
      const [eventHours, eventMinutes] = eventTime.split(':').map(Number);
      const eventTotalMinutes = eventHours * 60 + eventMinutes;
      const diffMinutes = eventTotalMinutes - currentTotalMinutes;

      // แจ้งเตือนเฉพาะช่วง 10 นาที และ 3 นาที
      if (diffMinutes === 10 || diffMinutes === 3) {
        let content = `⏰ อีก ${diffMinutes} นาที\n**${eventName}**\nเวลาเริ่มกิจกรรม ${eventTime} น.`;

        // แท็ก @everyone เฉพาะช่วงที่กำหนด
        if (diffMinutes === 10 || diffMinutes === 3) {
          content = `@everyone ` + content;
        }

        const embed = {
          title: `⏰ อีก ${diffMinutes} นาที`,
          description: content,
          color: 0x3498db
        };

        if (env.DISCORD_WEBHOOK_URL) {
          await sendDiscordMessage(env.DISCORD_WEBHOOK_URL, content, embed);
        }
      }
    }
  }
};
