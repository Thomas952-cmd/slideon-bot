const {
  Client,
  GatewayIntentBits,
  REST,
  Routes,
  SlashCommandBuilder,
  EmbedBuilder,
  PermissionFlagsBits,
} = require("discord.js");
const express = require("express");
const cron = require("node-cron");

const BOT_TOKEN = process.env.BOT_TOKEN;
const CLIENT_ID = process.env.CLIENT_ID || "1582832377569222720";
const CHANNEL_ID = process.env.CHANNEL_ID || "1582831810700640336";
const PORT = process.env.PORT || 3000;
const TIME_ZONE = "Asia/Bangkok";

if (!BOT_TOKEN) {
  console.error("Missing BOT_TOKEN environment variable.");
  process.exit(1);
}

const events = [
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
  ["23:20", "โดรนส่งของ (ไม่ธรรมดา)"],
];

const reminderOffsets = [10, 5, 4, 3, 2, 1, 0];

const client = new Client({
  intents: [GatewayIntentBits.Guilds],
});

const app = express();
app.get("/", (_req, res) => res.status(200).send("SLIDEON BOT is running."));
app.get("/health", (_req, res) => res.status(200).json({ status: "ok" }));
app.listen(PORT, () => console.log(`Health server listening on ${PORT}`));

function getBangkokParts(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: TIME_ZONE,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const hour = Number(parts.find((p) => p.type === "hour").value);
  const minute = Number(parts.find((p) => p.type === "minute").value);
  return { hour, minute, totalMinutes: hour * 60 + minute };
}

function getNextEvent() {
  const now = getBangkokParts();
  const nowMinutes = now.totalMinutes;
  const upcoming = events
    .map(([time, name]) => {
      const [hour, minute] = time.split(":").map(Number);
      return { time, name, minutes: hour * 60 + minute };
    })
    .filter((event) => event.minutes > nowMinutes)
    .sort((a, b) => a.minutes - b.minutes)[0];

  if (upcoming) {
    return { ...upcoming, minutesRemaining: upcoming.minutes - nowMinutes, tomorrow: false };
  }

  const [time, name] = events[0];
  return {
    time,
    name,
    minutes: Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5)),
    minutesRemaining: 1440 - nowMinutes + Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5)),
    tomorrow: true,
  };
}

async function getAnnouncementChannel() {
  const channel = await client.channels.fetch(CHANNEL_ID);
  if (!channel || ! channel.isTextBased() || !channel.send) {
    throw new Error(`Channel ${CHANNEL_ID} is not a text channel or is inaccessible.`);
  }
  return channel;
}

async function sendEventNotice(eventName, eventTime, minutesBefore) {
  try {
    const channel = await getAnnouncementChannel();
    const title = minutesBefore === 0
      ? `🚨 กิจกรรมเริ่มแล้ว!`
      : `⏰ อีก ${minutesBefore} นาที`;
    const embed = new EmbedBuilder()
      .setColor(minutesBefore === 0 ? 0xE53935 : 0xF5A623)
      .setTitle(title)
      .setDescription(`**${eventName}**`)
      .addFields({ name: "เวลาเริ่มกิจกรรม", value: `${eventTime} น.`, inline: true })
      .setFooter({ text: "SLIDEON BOT • เวลาไทย (GMT+7)" })
      .setTimestamp();

    await channel.send({
      content: "@everyone",
      embeds: [embed],
      allowedMentions: { parse: ["everyone"] },
    });
    console.log(`Sent notice: ${eventName} at ${eventTime}, offset ${minutesBefore}`);
  } catch (error) {
    console.error("Failed to send event notice:", error);
  }
}

function scheduleDailyEvents() {
  for (const [eventTime, eventName] of events) {
    const [hour, minute] = eventTime.split(":").map(Number);

    for (const offset of reminderOffsets) {
      let reminderHour = hour;
      let reminderMinute = minute - offset;

      while (reminderMinute < 0) {
        reminderMinute += 60;
        reminderHour -= 1;
      }
      if (reminderHour < 0) reminderHour += 24;

      const expression = `${reminderMinute} ${reminderHour} * * *`;
      cron.schedule(
        expression,
        () => sendEventNotice(eventName, eventTime, offset),
        { timezone: TIME_ZONE }
      );
    }
  }
  console.log(`Scheduled ${events.length} daily events in ${TIME_ZONE}.`);
}

async function registerSlashCommands() {
  const commands = [
    new SlashCommandBuilder()
      .setName("test")
      .setDescription("ส่งข้อความทดสอบไปยังห้องประกาศ")
      .toJSON(),
    new SlashCommandBuilder()
      .setName("next")
      .setDescription("ดูว่ากิจกรรมถัดไปคืออะไร")
      .toJSON(),
  ];

  const rest = new REST({ version: "10" }).setToken(BOT_TOKEN);
  await rest.put(Routes.applicationCommands(CLIENT_ID), { body: commands });
  console.log("Registered slash commands: /test, /next");
}

client.once("ready", async () => {
  console.log(`Logged in as ${client.user.tag}`);
  scheduleDailyEvents();

  try {
    await registerSlashCommands();
  } catch (error) {
    console.error("Could not register slash commands:", error);
  }
});

client.on("interactionCreate", async (interaction) => {
  if (!interaction.isChatInputCommand()) return;

  if (interaction.commandName === "test") {
    await interaction.deferReply({ ephemeral: true });
    try {
      const channel = await getAnnouncementChannel();
      await channel.send({
        content: "@everyone 🧪 **ทดสอบระบบแจ้งเตือน SLIDEON BOT**\nถ้าคุณเห็นข้อความนี้ แสดงว่าบอตส่งข้อความเข้าห้องประกาศได้แล้ว!",
        allowedMentions: { parse: ["everyone"] },
      });
      await interaction.editReply("ส่งข้อความทดสอบเข้าห้องประกาศเรียบร้อยแล้วครับ");
    } catch (error) {
      console.error("Test command failed:", error);
      await interaction.editReply("ส่งไม่สำเร็จ ตรวจสอบสิทธิ์บอตและ CHANNEL_ID ใน Render Logs ครับ");
    }
  }

  if (interaction.commandName === "next") {
    const next = getNextEvent();
    const hours = Math.floor(next.minutesRemaining / 60);
    const minutes = next.minutesRemaining % 60;
    const when = next.tomorrow ? "พรุ่งนี้" : "วันนี้";
    const embed = new EmbedBuilder()
      .setColor(0x5865F2)
      .setTitle("📅 กิจกรรมถัดไปของ SLIDEON")
      .setDescription(`**${next.name}**`)
      .addFields(
        { name: "เวลา", value: `${when} ${next.time} น.`, inline: true },
        { name: "เหลืออีก", value: `${hours > 0 ? `${hours} ชั่วโมง ` : ""}${minutes} นาที`, inline: true }
      )
      .setFooter({ text: "เวลาไทย (GMT+7)" });
    await interaction.reply({ embeds: [embed], ephemeral: true });
  }
});

client.login(BOT_TOKEN);
