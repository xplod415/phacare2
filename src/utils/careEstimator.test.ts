import test from 'node:test';
import assert from 'node:assert/strict';
import { HOSPITALS, INITIAL_SENIORS } from '../data/seedData';
import {
  calculateCarpoolSplit,
  calculateServicePricing,
  estimateHospitalVisit,
  generateDoctorNoteICS,
  isMorningPeakHour,
  isPastDate,
  validateSeniorProfileInput,
} from './careEstimator';

test('isMorningPeakHour detects morning hospital rush accurately', () => {
  assert.equal(isMorningPeakHour('07:30'), true);
  assert.equal(isMorningPeakHour('10:30'), true);
  assert.equal(isMorningPeakHour('13:30'), false);
});

test('estimateHospitalVisit recommends Care-Plus and Relay Shift for Siriraj morning high-complexity visit', () => {
  const siriraj = HOSPITALS.find((h) => h.id === 'siriraj')!;
  const cardio = siriraj.departments[0];
  const senior = INITIAL_SENIORS[0];

  const est = estimateHospitalVisit(siriraj, cardio, '08:00', senior);
  assert.equal(est.peakAdjusted, true);
  assert.equal(est.recommendedTier, 'care_plus');
  assert.equal(est.relayShiftRecommended, true);
  assert.ok(est.estimatedTotalMins >= 240);
});

test('estimateHospitalVisit recommends Safe Drop-off for fast private hospital visit without complex needs', () => {
  const samitivej = HOSPITALS.find((h) => h.id === 'samitivej')!;
  const general = samitivej.departments[2];

  const est = estimateHospitalVisit(samitivej, general, '13:30');
  assert.equal(est.peakAdjusted, false);
  assert.equal(est.recommendedTier, 'safe_dropoff');
  assert.equal(est.relayShiftRecommended, false);
});

test('calculateServicePricing applies overtime and carpool discount accurately', () => {
  const priceNoCarpool = calculateServicePricing('hospital_buddy', 300, false);
  assert.equal(priceNoCarpool.baseTHB, 890);
  assert.equal(priceNoCarpool.overtimeTHB, 180); // 5 hours -> 1 extra hour
  assert.equal(priceNoCarpool.totalTHB, 1070);

  const priceWithCarpool = calculateServicePricing('hospital_buddy', 300, true, 180);
  assert.equal(priceWithCarpool.carpoolSavingsTHB, 180);
  assert.equal(priceWithCarpool.totalTHB, 890);
});

test('calculateCarpoolSplit divides base fare fairly and returns savings percentage', () => {
  const split = calculateCarpoolSplit(420, 3);
  assert.equal(split.perPersonTHB, 140);
  assert.equal(split.savingsPercent, 67);
});

test('generateDoctorNoteICS creates valid iCalendar payload', () => {
  const ics = generateDoctorNoteICS({
    seniorName: 'คุณตาสมปอง',
    hospitalName: 'โรงพยาบาลศิริราช',
    department: 'อายุรกรรมโรคหัวใจ',
    nextAppointmentDate: '2027-03-16',
    nextAppointmentTime: '08:30',
    summary: 'ตรวจติดตาม HbA1c',
  });
  assert.ok(ics.includes('BEGIN:VCALENDAR'));
  assert.ok(ics.includes('DTSTART;TZID=Asia/Bangkok:20270316T083000'));
  assert.ok(ics.includes('END:VCALENDAR'));
});

test('validateSeniorProfileInput rejects missing required fields', () => {
  const errors = validateSeniorProfileInput({
    name: '   ',
    age: 20,
    district: '',
    emergencyContact: '',
  });
  assert.ok(errors.name);
  assert.ok(errors.age);
  assert.ok(errors.district);
  assert.ok(errors.emergencyContact);
});

test('generateDoctorNoteICS escapes text, folds long lines and rolls 23:xx over midnight', () => {
  const ics = generateDoctorNoteICS({
    seniorName: 'คุณยาย',
    hospitalName: 'รพ.ตัวอย่าง, สาขา 1; ชั้น 2',
    department: 'ตรวจทั่วไป',
    nextAppointmentDate: '2027-03-16',
    nextAppointmentTime: '23:30',
    summary: 'บรรทัดแรก\nบรรทัดสอง, มีจุลภาค',
  });
  assert.ok(ics.includes('DTEND;TZID=Asia/Bangkok:20270317T003000'));
  assert.ok(ics.includes('LOCATION:รพ.ตัวอย่าง\\, สาขา 1\\; ชั้น 2'));
  assert.ok(ics.includes('BEGIN:VTIMEZONE'));
  for (const line of ics.split('\r\n')) {
    assert.ok(new TextEncoder().encode(line).length <= 75, 'line exceeds 75 octets');
  }
});

test('isPastDate flags dates before today only', () => {
  const now = new Date(2026, 11, 15);
  assert.equal(isPastDate('2026-12-14', now), true);
  assert.equal(isPastDate('2026-12-15', now), false);
  assert.equal(isPastDate('2026-12-20', now), false);
});
