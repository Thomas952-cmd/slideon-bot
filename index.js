const { Client, GatewayIntentBits, EmbedBuilder } = require('discord.js');
const cron = require('node-cron');
const express = require('express');

const TOKEN = process.env.BOT_TOKEN;
const CHANNEL_ID = process.env.CHANNEL_ID || '1582831810700640336';
const PORT = process.env.PORT || 3000;
const TIME_ZONE = 'Asia/Bangkok';

if (!TOKEN) {
  console.error('Missing BOT_TOKEN environment variable.');
  process.exit(1);
}

const events = [
  ['11:00', 'บุกคลังอาวุธ - แก๊ง'],
  ['11:20', 'โดรนส่งของ (ไม่ธรรมดา)'],
  ['12:00', 'ปล้นท่าเรือ'],
  ['12:20', 'บุกปล้นตู้เอทีเอ็ม'],
  ['13:00', 'บุกคลังอาวุธ - แก๊ง'],
  ['14:00', 'ปล้นท่าเรือ'],
  ['14:20', 'โดรนส่งของ (หายาก)'],
  ['14:40', 'บุกปล้นตู้เอทีเอ็ม'],
  ['15:00', 'บุกคลังอาวุธ - แก๊ง'],
  ['16:00', 'ปล้นท่าเรือ'],
  ['16:25', 'บุกปล้นตู้เอทีเอ็ม'],
  ['17:00', 'บุกคลังอาวุธ - แก๊ง'],
  ['18:00', 'ปล้นท่าเรือ'],
  ['18:20', 'โดรนส่งของ (อีปิก)'],
  ['19:00', 'บุกคลังอาวุธ - แก๊ง'],
  ['20:00', 'ปล้นท่าเรือ'],
  ['20:20', 'โดรนส่งของ (หายาก)'],
  ['21:00', 'บุกคลังอาวุธ - แก๊ง'],
  ['22:00', 'ปล้นท่าเรือ'],
  ['22:20', 'โดรนส่งของ (ตำนาน)'],
  ['23:20', 'โดรนส่งของ (ไม่ธรรมดา)']
];

const client = new Client({ intents: [GatewayIntentBits.Guilds] });
const app = express();

app.get('/', (_req, res) => res.status(200).send('SLIDEON BOT is running.'));
app.get('/health', (_req, res) => res.status(200).json({ status: 'ok' }));
app.listen(PORT, () => console.log(`Health server listening on ${PORT}`));

async function announce(eventName, eventTime, minutesLeft) {
  try {
    const channel = await client.channels.fetch(CHANNEL_ID);
    if (!channel || !channel.isTextBased()) {
      console.error(`Channel ${CHANNEL_ID} not found or is not text-based.`);
      return;
    }

    const title = minutesLeft === 0
      ? `🚨 ${eventName} — เริ่มกิจกรรมแล้ว!`
      : `📢 ${eventName} — อีก ${minutesLeft} นาที!`;

    const description = minutesLeft === 0
      ? 'ถึงเวลากิจกรรมแล้ว! สมาชิกแก๊งเตรียมตัวและเข้าร่วมได้เลย'
      : 'เตรียมกำลังพลให้พร้อม แล้วพบกันในกิจกรรม';

    const embed = new EmbedBuilder()
      .setColor(minutesLeft === 0 ? 0xD4AF37 : 0x202020)
      .setTitle(title)
      .setDescription(description)
      .addFields({ name: 'เวลาเริ่มกิจกรรม', value: `${eventTime} น. (เวลาไทย)`, inline: true })
      .setFooter({ text: 'SLIDEON GANG • OneState RP' })
      .setTimestamp();

    await channel.send({
      content: '@everyone',
      embeds: [embed],
      allowedMentions: { parse: ['everyone'] }
    });
    console.log(`Announced ${eventName} at ${eventTime}, ${minutesLeft} minutes remaining.`);
  } catch (error) {
    console.error('Announcement failed:', error);
  }
}

client.once('ready', () => {
  console.log(`Logged in as ${client.user.tag}`);

  for (const [time, name] of events) {
    const [hour, minute] = time.split(':').map(Number);
    const offsets = [10, 5, 4, 3, 2, 1, 0];

    for (const offset of offsets) {
      let total = hour * 60 + minute - offset;
      total = (total + 1440) % 1440;
      const runHour = Math.floor(total / 60);
      const runMinute = total % 60;
      const expression = `${runMinute} ${runHour} * * *`;

      cron.schedule(expression, () => {
        announce(name, time, offset);
      }, { timezone: TIME_ZONE });
    }
  }

  console.log(`Scheduled ${events.length} daily events in ${TIME_ZONE}.`);
});

client.login(TOKEN);
