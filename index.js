export default {
  async fetch(request, env, ctx) {
    if (!env.DISCORD_WEBHOOK_URL) {
      return new Response("Missing DISCORD_WEBHOOK_URL", { status: 500 });
    }

    const now = getBangkokTime();
    const currentTotalMinutes = now.getHours() * 60 + now.getMinutes();
    let nextEvent = null;

    for (let i = 0; i < EVENTS.length; i++) {
      const [eventTime, eventName] = EVENTS[i];
      const [eventHours, eventMinutes] = eventTime.split(':').map(Number);
      const eventTotalMinutes = eventHours * 60 + eventMinutes;

      // กรองหากิจกรรมที่ยังไม่ถึงเวลาในวันนี้
      if (eventTotalMinutes > currentTotalMinutes) {
        nextEvent = { time: eventTime, name: eventName };
        break;
      }
    }

    if (!nextEvent) {
      return new Response("No more events today", { status: 200 });
    }

    const [eventHours, eventMinutes] = nextEvent.time.split(':').map(Number);
    const eventTotalMinutes = eventHours * 60 + eventMinutes;
    const diffMinutes = eventTotalMinutes - currentTotalMinutes;

    const content = `🤖 ระบบบอทพร้อมทำงาน\n` +
      `⏰ กิจกรรมถัดไป: **${nextEvent.name}**\n` +
      `เหลือเวลาอีก: **${diffMinutes} นาที** (เริ่ม ${nextEvent.time} น.)\n\n` +
      formatFooter(now);
    
    await sendDiscordMessage(env.DISCORD_WEBHOOK_URL, content, '🤖 กิจกรรมถัดไป');
    return new Response("Next event notification sent!", { status: 200 });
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
          `${eventTime} น.\n\n` +
          `ถัดไป: ${nextEvent}\n` +
          formatFooter(now);

        await sendDiscordMessage(env.DISCORD_WEBHOOK_URL, content, `⏰ อีก ${diffMinutes} นาที`);
      }
    }
  }
};