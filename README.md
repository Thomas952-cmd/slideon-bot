# SLIDEON BOT

บอทประกาศกิจกรรมประจำวันของแก๊ง SLIDEON (เวลาไทย Asia/Bangkok)

## สิ่งที่บอททำ
- ประกาศก่อนกิจกรรม 10, 5, 4, 3, 2, 1 นาที
- ประกาศอีกครั้งเมื่อถึงเวลาเริ่ม
- ใช้ @everyone ทุกครั้ง
- มีหน้า health check สำหรับโฮสต์

## Environment Variables
- `BOT_TOKEN` = Bot Token จาก Discord Developer Portal (เก็บเป็นความลับ)
- `CHANNEL_ID` = 1582831810700640336
- `PORT` = Render กำหนดให้อัตโนมัติ

## คำสั่งเริ่ม
`npm start`

## สิทธิ์ Discord ที่ต้องมี
View Channel, Send Messages, Embed Links, Mention @everyone

ต้องเปิดสิทธิ์ Mention @everyone ให้ role ของบอทในห้องประกาศด้วย
