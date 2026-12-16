
const {
  Client,
  GatewayIntentBits,
  REST,
  Routes,
  SlashCommandBuilder,
  EmbedBuilder,
} = require("discord.js");

const express = require("express");
const cron = require("node-cron");

// =====================================
// CONFIGURATION
// =====================================

const BOT_TOKEN = process.env.BOT_TOKEN;
const CLIENT_ID = process.env.CLIENT_ID || "1582832377569222720";
const CHANNEL_ID = process.env.CHANNEL_ID || "1582831810700640336";
const PORT = Number(process.env.PORT || 3000);
const TIME_ZONE = "Asia/Bangkok";

if (!BOT_TOKEN) {
  console.error("ERROR: Missing BOT_TOKEN in Render Environment.");
  process.exit(1);
}

// =====================================
// EVENT SCHEDULE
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

const reminderOffsets = [10, 5, 4, 3, 2, 1, 0];

// =====================================
// DISCORD CLIENT
// =====================================

const client = new Client({
  intents: [GatewayIntentBits.Guilds],
});

// =====================================
// HEALTH SERVER FOR RENDER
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
    timezone: TIME_ZONE,
  });
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`Health server listening on ${PORT}`);
});

// =====================================
// TIME FUNCTIONS
// =====================================

function getBangkokParts(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: TIME_ZONE,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);

  const hour = Number(
    parts.find((part) => part.type === "hour").value
  );

  const minute = Number(
    parts.find((part) => part.type === "minute").value
  );

  return {
    hour,
    minute,
    totalMinutes: hour * 60 + minute,
  };
}

function getNextEvent() {
  const now = getBangkokParts();
  const nowMinutes = now.totalMinutes;

  const upcoming = events
    .map(([time, name]) => {
      const [hour, minute] = time.split(":").map(Number);

      return {
        time,
        name,
        minutes: hour * 60 + minute,
      };
    })
    .filter((event) => event.minutes > nowMinutes)
    .sort((a, b) => a.minutes - b.minutes)[0];

  if (upcoming) {
    return {
      ...upcoming,
      minutesRemaining: upcoming.minutes - nowMinutes,
      tomorrow: false,
    };
  }

  const [time, name] = events[0];
  const [hour, minute] = time.split(":").map(Number);

  return {
    time,
    name,
    minutes: hour * 60 + minute,
    minutesRemaining: 1440 - nowMinutes + hour * 60 + minute,
    tomorrow: true,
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
      `Cannot access announcement channel: ${CHANNEL_ID}`
    );
  }

  return channel;
}

// =====================================
// SEND EVENT REMINDERS
// =====================================

async function sendEventNotice(eventName, eventTime, minutesBefore) {
  try {
    const channel = await getAnnouncementChannel();

    const title =
      minutesBefore === 0
        ? "🚨 กิจกรรมเริ่มแล้ว!"
        : `⏰ อีก ${minutesBefore} นาที`;

    const embed = new EmbedBuilder()
      .setColor(minutesBefore === 0 ? 0xE53935 : 0xF5A623)
      .setTitle(title)
      .setDescription(`**${eventName}**`)
      .addFields({
        name: "เวลาเริ่มกิจกรรม",
        value: `${eventTime} น.`,
        inline: true,
      })
      .setFooter({
        text: "SLIDEON BOT • เวลาไทย (GMT+7)",
      })
      .setTimestamp();

    await channel.send({
      content: "@everyone",
      embeds: [embed],
      allowedMentions: {
        parse: ["everyone"],
      },
    });

    console.log(
      `NOTICE SENT: ${eventName} | ${eventTime} | ${minutesBefore} min`
    );
  } catch (error) {
    console.error("NOTICE ERROR:", error);
  }
}

// =====================================
// DAILY SCHEDULER
// =====================================

function scheduleDailyEvents() {
  let scheduledCount = 0;

  for (const [eventTime, eventName] of events) {
    const [hour, minute] = eventTime.split(":").map(Number);

    for (const offset of reminderOffsets) {
      let reminderHour = hour;
      let reminderMinute = minute - offset;

      while (reminderMinute < 0) {
        reminderMinute += 60;
        reminderHour -= 1;
      }

      if (reminderHour < 0) {
        reminderHour += 24;
      }

      const expression =
        `${reminderMinute} ${reminderHour} * * *`;

      cron.schedule(
        expression,
        () => {
          sendEventNotice(eventName, eventTime, offset);
        },
        {
          timezone: TIME_ZONE,
        }
      );

      scheduledCount++;
    }
  }

  console.log(
    `Scheduled ${scheduledCount} reminders for ${events.length} events.`
  );
}

// =====================================
// REGISTER SLASH COMMANDS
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

  console.log("SLASH COMMANDS REGISTERED: /test, /next");
}

// =====================================
// BOT READY
// =====================================

client.once("clientReady", async () => {
  console.log(`BOT ONLINE: ${client.user.tag}`);

  scheduleDailyEvents();

  try {
    await registerSlashCommands();
  } catch (error) {
    console.error("SLASH COMMAND REGISTER ERROR:", error);
  }

  console.log("SLIDEON BOT READY.");
});

// =====================================
// SLASH COMMAND HANDLER
// =====================================

client.on("interactionCreate", async (interaction) => {
  if (!interaction.isChatInputCommand()) return;

  console.log(
    `INTERACTION RECEIVED: ${interaction.commandName}`
  );

  // ตอบ Discord ทันที ป้องกัน Application did not respond
  try {
    await interaction.deferReply({
      ephemeral: true,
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
          "ถ้าคุณเห็นข้อความนี้ แสดงว่าบอทส่งข้อความเข้าห้องประกาศได้แล้ว!",
        allowedMentions: {
          parse: ["everyone"],
        },
      });

      await interaction.editReply(
        "✅ ส่งข้อความทดสอบเข้าห้องประกาศเรียบร้อยแล้วครับ"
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

      const minutes = next.minutesRemaining % 60;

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
        "❌ คำสั่งทำงานไม่สำเร็จ กรุณาตรวจสอบ Render Logs ครับ"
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

process.on("unhandledRejection", (error) => {
  console.error("UNHANDLED REJECTION:", error);
});

// =====================================
// LOGIN
// =====================================

client.login(BOT_TOKEN).catch((error) => {
  console.error("BOT LOGIN FAILED:", error);
  process.exit(1);
});
