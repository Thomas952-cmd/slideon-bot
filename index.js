
const {
  Client,
  GatewayIntentBits,
  REST,
  Routes,
  SlashCommandBuilder,
  EmbedBuilder,
  MessageFlags,
} = require("discord.js");

const express = require("express");

// =====================================
// CONFIGURATION
// =====================================

const BOT_TOKEN = process.env.BOT_TOKEN;
const CLIENT_ID =
  process.env.CLIENT_ID || "1582832377569222720";
const CHANNEL_ID =
  process.env.CHANNEL_ID || "1582831810700640336";

const PORT = Number(process.env.PORT || 10000);
const TIME_ZONE = "Asia/Bangkok";

const reminderOffsets = [10, 5, 4, 3, 2, 1, 0];

if (!BOT_TOKEN) {
  console.error("ERROR: Missing BOT_TOKEN.");
  process.exit(1);
}

// =====================================
// EVENT SCHEDULE - 21 EVENTS
// =====================================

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

// =====================================
// DISCORD CLIENT
// =====================================

const client = new Client({
  intents: [GatewayIntentBits.Guilds],
});

// =====================================
// HEALTH SERVER
// =====================================

const app = express();

app.get("/", (req, res) => {
  res.status(200).send("SLIDEON BOT is running.");
});

app.get("/health", (req, res) => {
  res.status(200).json({
    status: "online",
    bot: client.isReady(),
    events: events.length,
    remindersPerEvent: reminderOffsets.length,
    totalDailyReminders:
      events.length * reminderOffsets.length,
    timezone: TIME_ZONE,
    uptime: Math.floor(process.uptime()),
  });
});

const server = app.listen(PORT, "0.0.0.0", () => {
  console.log(`Health server listening on ${PORT}`);
});

server.on("error", (error) => {
  console.error("HEALTH SERVER ERROR:", error);
});

// =====================================
// TIME FUNCTIONS
// =====================================

function getBangkokParts(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);

  const get = (type) =>
    Number(parts.find((p) => p.type === type).value);

  return {
    year: get("year"),
    month: get("month"),
    day: get("day"),
    hour: get("hour"),
    minute: get("minute"),
    second: get("second"),
  };
}

function getBangkokTimestamp() {
  const p = getBangkokParts();

  return Date.UTC(
    p.year,
    p.month - 1,
    p.day,
    p.hour,
    p.minute,
    p.second
  );
}

function getDateKey(timestamp) {
  const date = new Date(timestamp);

  return [
    date.getUTCFullYear(),
    String(date.getUTCMonth() + 1).padStart(2, "0"),
    String(date.getUTCDate()).padStart(2, "0"),
  ].join("-");
}

// =====================================
// NEXT EVENT
// =====================================

function getNextEvent() {
  const now = getBangkokTimestamp();

  const candidates = [];

  const today = getBangkokParts();

  for (let day = 0; day <= 1; day++) {
    const baseDate = Date.UTC(
      today.year,
      today.month - 1,
      today.day + day
    );

    for (const [time, name] of events) {
      const [hour, minute] = time.split(":").map(Number);

      const timestamp =
        baseDate + (hour * 60 + minute) * 60000;

      if (timestamp > now) {
        candidates.push({
          time,
          name,
          timestamp,
          dateKey: getDateKey(timestamp),
        });
      }
    }
  }

  candidates.sort((a, b) => a.timestamp - b.timestamp);

  const next = candidates[0];

  if (!next) {
    throw new Error("Cannot calculate next event.");
  }

  const minutesRemaining = Math.ceil(
    (next.timestamp - now) / 60000
  );

  return {
    ...next,
    minutesRemaining,
    tomorrow:
      next.dateKey !== getDateKey(now),
  };
}

// =====================================
// ANNOUNCEMENT CHANNEL
// =====================================

async function getAnnouncementChannel() {
  const channel = await client.channels.fetch(CHANNEL_ID);

  if (
    !channel ||
    !channel.isTextBased() ||
    typeof channel.send !== "function"
  ) {
    throw new Error(
      `Cannot access channel: ${CHANNEL_ID}`
    );
  }

  return channel;
}

// =====================================
// REMINDER DUPLICATE PROTECTION
// =====================================

// เก็บประวัติในหน่วยความจำระหว่างที่โปรแกรมทำงาน
const sentReminders = new Set();
const remindersInFlight = new Set();

function makeReminderKey(dateKey, eventTime, offset) {
  return `${dateKey}|${eventTime}|${offset}`;
}

// =====================================
// SEND REMINDER
// =====================================

async function sendEventNotice(
  eventName,
  eventTime,
  minutesBefore,
  dateKey
) {
  const key = makeReminderKey(
    dateKey,
    eventTime,
    minutesBefore
  );

  if (
    sentReminders.has(key) ||
    remindersInFlight.has(key)
  ) {
    return;
  }

  remindersInFlight.add(key);

  try {
    const channel = await getAnnouncementChannel();

    const title =
      minutesBefore === 0
        ? "🚨 กิจกรรมเริ่มแล้ว!"
        : `⏰ อีก ${minutesBefore} นาที`;

    const embed = new EmbedBuilder()
      .setColor(
        minutesBefore === 0 ? 0xE53935 : 0xF5A623
      )
      .setTitle(title)
      .setDescription(`**${eventName}**`)
      .addFields({
        name: "เวลาเริ่มกิจกรรม",
        value: `${eventTime} น.`,
        inline: true,
      })
      .setFooter({
        text: `SLIDEON BOT • ${key}`,
      })
      .setTimestamp();

    await channel.send({
      content: "@everyone",
      embeds: [embed],
      allowedMentions: {
        parse: ["everyone"],
      },
    });

    sentReminders.add(key);

    console.log(
      `NOTICE SENT: ${key} | ${eventName}`
    );

  } catch (error) {
    console.error("NOTICE ERROR:", key, error);

  } finally {
    remindersInFlight.delete(key);
  }
}

// =====================================
// REAL-TIME SCHEDULER
// =====================================

let schedulerStarted = false;
let schedulerBusy = false;

async function checkReminders() {
  if (!client.isReady() || schedulerBusy) {
    return;
  }

  schedulerBusy = true;

  try {
    const now = getBangkokParts();

    // ไม่ส่งย้อนหลัง หากเริ่มโปรแกรมช้าเกินช่วงนี้
    if (now.second >= 15) {
      return;
    }

    const currentMinute =
      now.hour * 60 + now.minute;

    const todayKey = getDateKey(
      getBangkokTimestamp()
    );

    for (const [eventTime, eventName] of events) {
      const [eventHour, eventMinute] =
        eventTime.split(":").map(Number);

      const eventTotal =
        eventHour * 60 + eventMinute;

      for (const offset of reminderOffsets) {
        const reminderTotal = eventTotal - offset;

        if (reminderTotal !== currentMinute) {
          continue;
        }

        const key = makeReminderKey(
          todayKey,
          eventTime,
          offset
        );

        if (
          sentReminders.has(key) ||
          remindersInFlight.has(key)
        ) {
          continue;
        }

        await sendEventNotice(
          eventName,
          eventTime,
          offset,
          todayKey
        );
      }
    }

    // ล้างประวัติของวันเก่า
    // ไม่กระทบประวัติของวันนี้
    for (const key of sentReminders) {
      if (!key.startsWith(todayKey)) {
        sentReminders.delete(key);
      }
    }

  } catch (error) {
    console.error("SCHEDULER ERROR:", error);

  } finally {
    schedulerBusy = false;
  }
}

function startScheduler() {
  if (schedulerStarted) {
    return;
  }

  schedulerStarted = true;

  console.log(
    `SCHEDULER STARTED: ${events.length} events`
  );

  console.log(
    `REMINDERS: ${events.length * reminderOffsets.length} per day`
  );

  console.log(`TIMEZONE: ${TIME_ZONE}`);

  // ตรวจสอบทันที
  checkReminders();

  // ตรวจสอบทุก 5 วินาที
  setInterval(() => {
    checkReminders();
  }, 5000);
}

// =====================================
// SLASH COMMAND REGISTRATION
// =====================================

async function registerSlashCommands() {
  const commands = [
    new SlashCommandBuilder()
      .setName("test")
      .setDescription("ทดสอบระบบส่งข้อความ"),

    new SlashCommandBuilder()
      .setName("next")
      .setDescription("ดูกิจกรรมถัดไป"),
  ].map((command) => command.toJSON());

  const rest = new REST({
    version: "10",
  }).setToken(BOT_TOKEN);

  await rest.put(
    Routes.applicationCommands(CLIENT_ID),
    {
      body: commands,
    }
  );

  console.log(
    "SLASH COMMANDS REGISTERED: /test, /next"
  );
}

// =====================================
// BOT READY
// =====================================

client.once("clientReady", async () => {
  console.log(`BOT ONLINE: ${client.user.tag}`);

  startScheduler();

  try {
    await registerSlashCommands();
  } catch (error) {
    console.error(
      "SLASH COMMAND REGISTER ERROR:",
      error
    );
  }

  console.log("SLIDEON BOT READY.");
});

// =====================================
// SLASH COMMAND HANDLER
// =====================================

client.on("interactionCreate", async (interaction) => {
  if (!interaction.isChatInputCommand()) {
    return;
  }

  console.log(
    `INTERACTION RECEIVED: ${interaction.commandName}`
  );

  try {
    await interaction.deferReply({
      flags: MessageFlags.Ephemeral,
    });
  } catch (error) {
    console.error("INTERACTION ACK ERROR:", error);
    return;
  }

  try {
    // ---------------------------------
    // /test
    // ---------------------------------

    if (interaction.commandName === "test") {
      const channel = await getAnnouncementChannel();

      await channel.send({
        content:
          "@everyone 🧪 **ทดสอบระบบแจ้งเตือน SLIDEON BOT**\n" +
          "ถ้าคุณเห็นข้อความนี้ แสดงว่าระบบส่งข้อความทำงานแล้ว!",
        allowedMentions: {
          parse: ["everyone"],
        },
      });

      await interaction.editReply(
        "✅ ส่งข้อความทดสอบเรียบร้อยแล้วครับ"
      );

      console.log("TEST COMMAND SUCCESS.");
      return;
    }

    // ---------------------------------
    // /next
    // ---------------------------------

    if (interaction.commandName === "next") {
      const next = getNextEvent();

      const hours = Math.floor(
        next.minutesRemaining / 60
      );

      const minutes =
        next.minutesRemaining % 60;

      const when = next.tomorrow
        ? "พรุ่งนี้"
        : "วันนี้";

      const remaining =
        `${hours > 0 ? `${hours} ชั่วโมง ` : ""}${minutes} นาที`;

      const embed = new EmbedBuilder()
        .setColor(0x5865F2)
        .setTitle("📅 กิจกรรมถัดไปของ SLIDEON")
        .setDescription(`**${next.name}**`)
        .addFields(
          {
            name: "🕒 เวลา",
            value: `${when} ${next.time} น.`,
            inline: true,
          },
          {
            name: "⏳ เหลืออีก",
            value: remaining,
            inline: true,
          }
        )
        .setFooter({
          text: "SLIDEON BOT • เวลาไทย (GMT+7)",
        })
        .setTimestamp();

      await interaction.editReply({
        embeds: [embed],
      });

      console.log("NEXT COMMAND SUCCESS.");
      return;
    }

    await interaction.editReply(
      "ไม่พบคำสั่งนี้ครับ"
    );

  } catch (error) {
    console.error(
      `COMMAND ERROR (${interaction.commandName}):`,
      error
    );

    try {
      await interaction.editReply(
        "❌ คำสั่งทำงานไม่สำเร็จ กรุณาตรวจสอบ Logs"
      );
    } catch (replyError) {
      console.error("REPLY ERROR:", replyError);
    }
  }
});

// =====================================
// ERROR HANDLING
// =====================================

client.on("error", (error) => {
  console.error("DISCORD CLIENT ERROR:", error);
});

client.on("shardError", (error) => {
  console.error("DISCORD SHARD ERROR:", error);
});

process.on("unhandledRejection", (error) => {
  console.error("UNHANDLED REJECTION:", error);
});

process.on("uncaughtException", (error) => {
  console.error("UNCAUGHT EXCEPTION:", error);
  process.exit(1);
});

// =====================================
// LOGIN
// =====================================

client.login(BOT_TOKEN).catch((error) => {
  console.error("BOT LOGIN FAILED:", error);
  process.exit(1);
});
