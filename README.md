# พาแคร์ (PhaCare)

แพลตฟอร์มต้นแบบ (prototype) สำหรับพาผู้สูงอายุพบแพทย์: ประเมินเวลารอ จับคู่ผู้ดูแล ติดตามสถานะ โปรไฟล์รู้ใจ และเดินทางร่วมกัน

> **สถานะ: โหมดสาธิต** ข้อมูลผู้ดูแล โรงพยาบาล เวลารอ และหน้าจอ VDO Call เป็นข้อมูลจำลอง ยังไม่มีการชำระเงิน การแจ้งเตือนจริง หรือวิดีโอจริง

## เริ่มใช้งาน
```bash
npm install
npm run dev      # รันในเครื่อง
npm test         # unit test (ตัวคำนวณ + ตรวจ Firestore rules แบบ string)
npm run build
```

## Firebase
- ตั้งค่าใน `firebase-applet-config.json` (ค่า web config เปิดเผยได้ แต่ควรจำกัด API key ตามโดเมนใน Google Cloud)
- ใส่ `recaptchaSiteKey` เพื่อเปิด App Check อัตโนมัติ
- Deploy กฎความปลอดภัยจาก `firestore.rules` (ดูเหตุผลใน `security_spec.md`)
- ผู้ใช้ที่ล็อกอิน: การจองอัปเดตแบบสด (`onSnapshot`) และข้อมูลที่สร้างก่อนล็อกอินจะถูกอัปโหลดแบบรวม ไม่เขียนทับ

## ที่ยังไม่ได้ทำ
ชำระเงิน (PromptPay), แจ้งเตือน LINE/Push, บัญชีผู้ดูแลแยกจากครอบครัว, VDO Call จริง (WebRTC), ยกเลิก/เลื่อนนัด, รีวิว, carpool ผ่าน Firestore
