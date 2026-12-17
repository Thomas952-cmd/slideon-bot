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
    const currentHours = now.getHours().toString().padStart(2, '0');
    const currentMinutes = now.getMinutes().toString().padStart(2, '0');
    const currentTotalMinutes = now.getHours() * 60 + now.getMinutes();

    for (const [eventTime, eventName] of EVENTS) {
      const [eventHours, eventMinutes] = eventTime.split(':').map(Number);
      const eventTotalMinutes = eventHours * 60 + eventMinutes;
      const diffMinutes = eventTotalMinutes - currentTotalMinutes;

      if ([0, 1, 2, 3, 4, 5, 10].includes(diffMinutes)) {
        let content = '';
        let title = '';

        if (diffMinutes === 0) {
          title = '🚨 กิจกรรมเริ่มแล้ว!';
          content = `@everyone **${eventName}** เริ่มกิจกรรมแล้วตอนนี้ (${eventTime} น.)`;
        } else {
          title = `⏰ อีก ${diffMinutes} นาที`;
          content = `**${eventName}**\nเวลาเริ่มกิจกรรม ${eventTime} น.`;
          if ([1, 3, 10].includes(diffMinutes)) {
            content = `@everyone ` + content;
          }
        }

        const embed = {
          title: title,
          description: content,
          color: diffMinutes === 0 ? 0xe74c3c : 0x3498db
        };

        if (env.DISCORD_WEBHOOK_URL) {
          await sendDiscordMessage(env.DISCORD_WEBHOOK_URL, content, embed);
        }
      }
    }
  }
};
