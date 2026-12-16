import { SERVICE_TIERS } from '../data/seedData';
import type {
  DepartmentWaitProfile,
  HospitalInfo,
  PricingBreakdown,
  SeniorProfile,
  ServiceTierId,
  TimeEstimateResult,
} from '../types/phacare';

export function isMorningPeakHour(timeStr: string): boolean {
  const [hh, mm] = timeStr.split(':').map(Number);
  if (Number.isNaN(hh) || Number.isNaN(mm)) return false;
  const totalMins = hh * 60 + mm;
  return totalMins >= 6 * 60 + 30 && totalMins <= 10 * 60 + 30;
}

export function estimateHospitalVisit(
  hospital: HospitalInfo,
  department: DepartmentWaitProfile,
  appointmentTime: string,
  senior?: SeniorProfile,
): TimeEstimateResult {
  const peakAdjusted = isMorningPeakHour(appointmentTime);
  const peakMultiplier =
    hospital.type === 'public' ? (peakAdjusted ? 1.15 : 0.85) : peakAdjusted ? 1.1 : 0.95;

  const estimatedWaitMins = Math.round(department.avgQueueMins * peakMultiplier);
  const mobilityBufferMins =
    senior && (senior.mobilityAid.includes('รถเข็น') || senior.mobilityAid.includes('ไม้เท้า'))
      ? 15
      : 0;

  const estimatedTotalMins =
    estimatedWaitMins +
    department.avgConsultMins +
    hospital.parkingWalkMins * 2 +
    30 + // pharmacy & payment buffer
    mobilityBufferMins;

  let recommendedTier: ServiceTierId = 'hospital_buddy';
  let recommendationReason = 'แนะนำผู้ช่วยเดินเรื่องและรอคิวเป็นเพื่อนตลอดรอบตรวจ';

  const hasComplexSeniorNeeds =
    Boolean(senior) &&
    (senior!.chronicConditions.length >= 3 ||
      senior!.mobilityAid.includes('รถเข็น') ||
      senior!.hearingNote.includes('หูตึง'));

  if (hasComplexSeniorNeeds || department.complexityLevel === 'high') {
    recommendedTier = 'care_plus';
    recommendationReason =
      'แนะนำ Care-Plus (ผู้ช่วยพยาบาล) เนื่องจากเป็นแผนกเฉพาะทางหรือผู้สูงอายุมีข้อจำกัดเฉพาะตัวที่ต้องสื่อสารกับแพทย์อย่างใกล้ชิด';
  } else if (hospital.type === 'private' && estimatedTotalMins <= 115 && !hasComplexSeniorNeeds) {
    recommendedTier = 'safe_dropoff';
    recommendationReason =
      'โรงพยาบาลเอกชนคิวรอสั้น (< 2 ชม.) แนะนำ Safe Drop-off รับ-ส่งถึงจุดคัดกรองเพื่อประหยัดค่าใช้จ่าย';
  }

  const relayShiftRecommended = estimatedTotalMins >= 240;
  const hours = Math.floor(estimatedTotalMins / 60);
  const mins = estimatedTotalMins % 60;
  const shiftWindowLabel =
    mins > 0 ? `ประมาณ ${hours} ชม. ${mins} นาที` : `ประมาณ ${hours} ชั่วโมง`;

  return {
    estimatedWaitMins,
    estimatedTotalMins,
    peakAdjusted,
    recommendedTier,
    recommendationReason,
    relayShiftRecommended,
    shiftWindowLabel,
  };
}

export function calculateServicePricing(
  tierId: ServiceTierId,
  estimatedTotalMins: number,
  carpoolJoined: boolean,
  carpoolSavingsTHB = 180,
): PricingBreakdown {
  const tier = SERVICE_TIERS.find((t) => t.id === tierId) ?? SERVICE_TIERS[1];
  const totalHours = Math.ceil(estimatedTotalMins / 60);
  const extraHours = Math.max(0, totalHours - tier.includedHours);
  const overtimeTHB = extraHours * tier.extraHourTHB;
  const savings = carpoolJoined ? carpoolSavingsTHB : 0;
  const totalTHB = Math.max(150, tier.basePriceTHB + overtimeTHB - savings);

  return {
    baseTHB: tier.basePriceTHB,
    overtimeTHB,
    carpoolSavingsTHB: savings,
    totalTHB,
  };
}

export function calculateCarpoolSplit(baseFareTHB: number, seatsTaken: number): {
  perPersonTHB: number;
  savingsPercent: number;
} {
  const safeSeats = Math.max(1, seatsTaken);
  const perPersonTHB = Math.ceil(baseFareTHB / safeSeats);
  const savingsPercent = Math.round(((baseFareTHB - perPersonTHB) / baseFareTHB) * 100);
  return { perPersonTHB, savingsPercent };
}

function escapeICSText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

// RFC 5545: content lines must be folded at 75 octets (never inside a UTF-8 character)
function foldICSLine(line: string): string {
  const encoder = new TextEncoder();
  const parts: string[] = [];
  let current = '';
  let bytes = 0;
  for (const ch of line) {
    const size = encoder.encode(ch).length;
    if (bytes + size > 74) {
      parts.push(current);
      current = ch;
      bytes = size;
    } else {
      current += ch;
      bytes += size;
    }
  }
  parts.push(current);
  return parts.join('\r\n ');
}

export function generateDoctorNoteICS(params: {
  seniorName: string;
  hospitalName: string;
  department: string;
  nextAppointmentDate: string;
  nextAppointmentTime: string;
  summary: string;
}): string {
  const cleanDate = params.nextAppointmentDate.replace(/-/g, '');
  const [hhRaw = '09', mmRaw = '00'] = params.nextAppointmentTime.split(':');
  const hh = Number(hhRaw) || 0;
  const mm = Number(mmRaw) || 0;
  const cleanTime = `${String(hh).padStart(2, '0')}${String(mm).padStart(2, '0')}00`;
  const dtStart = `${cleanDate}T${cleanTime}`;

  // Event lasts 1 hour; compute via Date so 23:xx rolls over to the next day correctly
  const [y, mo, d] = params.nextAppointmentDate.split('-').map(Number);
  const end = new Date(Date.UTC(y, (mo || 1) - 1, d || 1, hh + 1, mm));
  const pad = (n: number) => String(n).padStart(2, '0');
  const dtEnd = `${end.getUTCFullYear()}${pad(end.getUTCMonth() + 1)}${pad(end.getUTCDate())}T${pad(end.getUTCHours())}${pad(end.getUTCMinutes())}00`;
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//PhaCare//Hospital Appointment//TH',
    'BEGIN:VTIMEZONE',
    'TZID:Asia/Bangkok',
    'BEGIN:STANDARD',
    'DTSTART:19700101T000000',
    'TZOFFSETFROM:+0700',
    'TZOFFSETTO:+0700',
    'TZNAME:ICT',
    'END:STANDARD',
    'END:VTIMEZONE',
    'BEGIN:VEVENT',
    `UID:phacare-${cleanDate}-${cleanTime}-${Math.abs(hashCode(params.seniorName + params.hospitalName))}@phacare.app`,
    `DTSTAMP:${stamp}`,
    `DTSTART;TZID=Asia/Bangkok:${dtStart}`,
    `DTEND;TZID=Asia/Bangkok:${dtEnd}`,
    `SUMMARY:${escapeICSText(`พา${params.seniorName} พบแพทย์ (${params.department})`)}`,
    `LOCATION:${escapeICSText(params.hospitalName)}`,
    `DESCRIPTION:${escapeICSText(params.summary)}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ]
    .map(foldICSLine)
    .join('\r\n');
}

function hashCode(text: string): number {
  let h = 0;
  for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) | 0;
  return h;
}

/** True when a YYYY-MM-DD date is before today (local time). */
export function isPastDate(dateStr: string, now: Date = new Date()): boolean {
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  return Boolean(dateStr) && dateStr < today;
}

export interface SeniorFormErrors {
  name?: string;
  age?: string;
  district?: string;
  emergencyContact?: string;
}

export function validateSeniorProfileInput(input: {
  name: string;
  age: number;
  district: string;
  emergencyContact: string;
}): SeniorFormErrors {
  const errors: SeniorFormErrors = {};
  if (!input.name.trim()) {
    errors.name = 'กรุณาระบุชื่อ-นามสกุลผู้สูงอายุ';
  }
  if (!Number.isFinite(input.age) || input.age < 40 || input.age > 120) {
    errors.age = 'กรุณาระบุอายุระหว่าง 40 - 120 ปี';
  }
  if (!input.district.trim()) {
    errors.district = 'กรุณาระบุเขต/อำเภอที่พักอาศัย';
  }
  if (!input.emergencyContact.trim()) {
    errors.emergencyContact = 'กรุณาระบุผู้ติดต่อฉุกเฉินและเบอร์โทรศัพท์';
  }
  return errors;
}
