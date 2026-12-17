export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname === '/test') {
      const payload = {
        content: '@everyone',
        embeds: [{
          title: '⏰ อีก 5 นาที',
          description: '**โดรนส่งของ (หายาก)**\nเวลาเริ่มกิจกรรม',
          color: 0x5865f2,
          fields: [
            { name: 'เวลา', value: '14:20 น.', inline: true }
          ],
          footer: { text: 'SLIDEON BOT • 2026-12-17|14:20|5 | วันนี้ เวลา 14:15' }
        }]
      };
      await fetch(env.DISCORD_WEBHOOK, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      return new Response('Test webhook sent');
    }
    return new Response('Worker is ready');
  },
  async scheduled(event, env, ctx) {
    // โครงสร้างข้อความแจ้งเตือนตามเวลา
    const payload = {
      content: '@everyone',
      embeds: [{
        title: '⏰ อีก X นาที',
        description: '**ชื่อกิจกรรม**\nเวลาเริ่มกิจกรรม',
        color: 0x5865f2,
        fields: [
          { name: 'เวลา', value: 'HH:MM น.', inline: true }
        ],
        footer: { text: 'SLIDEON BOT • YYYY-MM-DD|HH:MM|X | วันนี้ เวลา HH:MM' }
      }]
    };
    await fetch(env.DISCORD_WEBHOOK, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
  }
};
