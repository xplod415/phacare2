import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  Car,
  Check,
  Clock,
  Heart,
  ShieldCheck,
  Stethoscope,
  UserCheck,
} from 'lucide-react';
import { HERO_IMAGE_URL, HOSPITALS, SERVICE_TIERS } from '../data/seedData';
import type {
  CareBooking,
  CaregiverProfile,
  CarpoolRide,
  SeniorProfile,
  ServiceTierId,
} from '../types/phacare';
import {
  calculateCarpoolSplit,
  calculateServicePricing,
  estimateHospitalVisit,
  isPastDate,
} from '../utils/careEstimator';
import { ResilientImage } from './ResilientImage';

interface BookingAndEstimatorViewProps {
  seniors: SeniorProfile[];
  caregivers: CaregiverProfile[];
  favoriteIds: string[];
  carpools: CarpoolRide[];
  activeBooking?: CareBooking;
  preselectedCaregiverId?: string;
  onCreateBooking: (booking: Omit<CareBooking, 'id' | 'ownerId'>) => void;
  onNavigateTab: (tab: 'home' | 'journey' | 'briefing' | 'caregivers' | 'carpool') => void;
}

export function BookingAndEstimatorView({
  seniors,
  caregivers,
  favoriteIds,
  carpools,
  activeBooking,
  preselectedCaregiverId,
  onCreateBooking,
  onNavigateTab,
}: BookingAndEstimatorViewProps) {
  const [selectedSeniorId, setSelectedSeniorId] = useState<string>(seniors[0]?.id ?? '');
  const [hospitalFilter, setHospitalFilter] = useState<'all' | 'public' | 'private'>('all');
  const [selectedHospitalId, setSelectedHospitalId] = useState<string>(HOSPITALS[0].id);
  const [selectedDepartment, setSelectedDepartment] = useState<string>(
    HOSPITALS[0].departments[0].name,
  );
  const [appointmentDate, setAppointmentDate] = useState<string>(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  });
  const [appointmentTime, setAppointmentTime] = useState<string>('08:00');
  const [manualTier, setManualTier] = useState<ServiceTierId | null>(null);
  const [selectedCaregiverId, setSelectedCaregiverId] = useState<string>(
    preselectedCaregiverId || caregivers[0].id,
  );
  const [joinCarpool, setJoinCarpool] = useState<boolean>(false);
  const [dateError, setDateError] = useState<string | null>(null);
  const [bookingConfirmedBanner, setBookingConfirmedBanner] = useState<string | null>(null);

  useEffect(() => {
    if (preselectedCaregiverId) {
      setSelectedCaregiverId(preselectedCaregiverId);
    }
  }, [preselectedCaregiverId]);

  const selectedSenior = useMemo(
    () => seniors.find((s) => s.id === selectedSeniorId) ?? seniors[0],
    [seniors, selectedSeniorId],
  );

  const filteredHospitals = useMemo(
    () =>
      HOSPITALS.filter((h) => (hospitalFilter === 'all' ? true : h.type === hospitalFilter)),
    [hospitalFilter],
  );

  const selectedHospital = useMemo(
    () => HOSPITALS.find((h) => h.id === selectedHospitalId) ?? HOSPITALS[0],
    [selectedHospitalId],
  );

  const selectedDeptObj = useMemo(
    () =>
      selectedHospital.departments.find((d) => d.name === selectedDepartment) ??
      selectedHospital.departments[0],
    [selectedHospital, selectedDepartment],
  );

  const estimate = useMemo(
    () =>
      estimateHospitalVisit(
        selectedHospital,
        selectedDeptObj,
        appointmentTime,
        selectedSenior,
      ),
    [selectedHospital, selectedDeptObj, appointmentTime, selectedSenior],
  );

  const activeTierId = manualTier ?? estimate.recommendedTier;

  const matchingCarpool = useMemo(
    () => carpools.find((c) => c.hospitalName === selectedHospital.name && c.isOpen),
    [carpools, selectedHospital.name],
  );

  const carpoolSavings = useMemo(() => {
    if (!matchingCarpool) return 0;
    const split = calculateCarpoolSplit(
      matchingCarpool.baseFareTHB,
      Math.min(matchingCarpool.maxSeats, matchingCarpool.seatsTaken + 1),
    );
    return Math.max(0, matchingCarpool.baseFareTHB - split.perPersonTHB);
  }, [matchingCarpool]);

  const pricing = useMemo(
    () =>
      calculateServicePricing(
        activeTierId,
        estimate.estimatedTotalMins,
        joinCarpool && Boolean(matchingCarpool),
        carpoolSavings,
      ),
    [activeTierId, estimate.estimatedTotalMins, joinCarpool, matchingCarpool, carpoolSavings],
  );

  const sortedCaregivers = useMemo(() => {
    return [...caregivers].sort((a, b) => {
      const aFav = favoriteIds.includes(a.id) ? 1 : 0;
      const bFav = favoriteIds.includes(b.id) ? 1 : 0;
      if (aFav !== bFav) return bFav - aFav;
      const aSupp = a.supportedTiers.includes(activeTierId) ? 1 : 0;
      const bSupp = b.supportedTiers.includes(activeTierId) ? 1 : 0;
      return bSupp - aSupp;
    });
  }, [caregivers, favoriteIds, activeTierId]);

  const selectedCaregiver =
    caregivers.find((c) => c.id === selectedCaregiverId) ?? sortedCaregivers[0];

  const handleHospitalChange = (newHospitalId: string) => {
    setSelectedHospitalId(newHospitalId);
    const hosp = HOSPITALS.find((h) => h.id === newHospitalId);
    if (hosp && hosp.departments.length > 0) {
      setSelectedDepartment(hosp.departments[0].name);
    }
    setManualTier(null);
    setJoinCarpool(false);
  };

  const handleConfirmBooking = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSenior || !selectedCaregiver) return;
    if (isPastDate(appointmentDate)) {
      setBookingConfirmedBanner(null);
      setDateError('กรุณาเลือกวันนัดหมายที่ไม่ใช่วันที่ผ่านมาแล้ว');
      return;
    }
    setDateError(null);

    const tierObj = SERVICE_TIERS.find((t) => t.id === activeTierId)!;
    onCreateBooking({
      seniorId: selectedSenior.id,
      seniorName: selectedSenior.name,
      hospitalId: selectedHospital.id,
      hospitalName: selectedHospital.name,
      hospitalType: selectedHospital.type,
      department: selectedDeptObj.name,
      serviceTier: activeTierId,
      caregiverId: selectedCaregiver.id,
      caregiverName: selectedCaregiver.name,
      appointmentDate,
      appointmentTime,
      estimatedWaitMins: estimate.estimatedWaitMins,
      estimatedTotalMins: estimate.estimatedTotalMins,
      estimatedPriceTHB: pricing.totalTHB,
      carpoolJoined: joinCarpool && Boolean(matchingCarpool),
      status: 'scheduled',
      relayActive: false,
      relayCaregiverName:
        caregivers.find((c) => c.id !== selectedCaregiver.id)?.name ?? 'คุณพิมพ์ชนก อารีรักษ์',
      digitalCareNote: `นัดหมายแพ็กเกจ ${tierObj.titleTh} · โปรไฟล์รู้ใจ: ${selectedSenior.hearingNote} / ${selectedSenior.mobilityAid}`,
      doctorNoteSummary: 'รอการบันทึกคำแนะนำแพทย์หลังพบแพทย์เสร็จสิ้น',
      nextAppointmentDate: '',
    });

    setBookingConfirmedBanner(
      `ยืนยันการจอง ${tierObj.titleTh} สำหรับ ${selectedSenior.name} ที่ ${selectedHospital.name} เรียบร้อยแล้ว`,
    );
  };

  return (
    <div className="space-y-10">
      {/* Split Editorial Hero */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 bg-white border border-[#DCE8E0] rounded-2xl p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div className="space-y-4">
            <p className="text-xs font-medium text-[#1B6B4A]">
              แพลตฟอร์มดูแลการพาผู้สูงอายุพบแพทย์ครบวงจร
            </p>
            <h1 className="text-2xl sm:text-4xl font-bold text-[#0F291E] leading-tight">
              พาคนที่คุณรักไปหาหมอ อย่างอุ่นใจในทุกขั้นตอน
            </h1>
            <p className="text-sm sm:text-base text-[#4A6357] leading-relaxed max-w-xl">
              จับคู่ผู้ดูแลที่ผ่านการคัดกรองและอบรมเฉพาะทาง คาดการณ์เวลารอคอยรายโรงพยาบาลล่วงหน้า
              พร้อมระบบส่งต่อไม้ผลัดเมื่อคิวยาว และสาย VDO Call 3 นาทีสุดท้ายในห้องตรวจสำหรับครอบครัว
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <a
              href="#booking-studio"
              className="inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[44px] bg-[#1B6B4A] text-white text-sm font-semibold rounded-xl hover:bg-[#15563B] transition-colors whitespace-nowrap shrink-0"
            >
              <span>คำนวณเวลาและจองบริการ</span>
              <ArrowRight className="w-4 h-4" />
            </a>
            {activeBooking && (
              <button
                type="button"
                onClick={() => onNavigateTab('journey')}
                className="inline-flex items-center justify-center gap-2 px-4 py-3 min-h-[44px] bg-[#EDF4EF] text-[#0F291E] text-sm font-medium rounded-xl hover:bg-[#DCE8E0] transition-colors whitespace-nowrap shrink-0"
              >
                <span>ติดตามเคสล่าสุด: {activeBooking.seniorName}</span>
              </button>
            )}
          </div>
        </div>

        <div className="lg:col-span-5 relative rounded-2xl overflow-hidden border border-[#DCE8E0] min-h-[240px] lg:min-h-[340px]">
          <ResilientImage
            src={HERO_IMAGE_URL}
            alt="ผู้ดูแลพาแคร์กำลังประคองผู้สูงอายุเข้าโรงพยาบาลอย่างอบอุ่น"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-x-0 bottom-0 p-5 bg-gradient-to-t from-[#0F291E]/90 via-[#0F291E]/55 to-transparent text-white">
            <p className="text-xs font-medium text-[#D1FAE5]">มาตรฐานความปลอดภัยและคุ้นเคย</p>
            <p className="text-sm font-semibold mt-0.5 leading-snug">
              ผู้ดูแลต้องผ่านการคัดกรองประวัติ · โปรไฟล์รู้ใจล่วงหน้า
            </p>
          </div>
        </div>
      </section>

      {/* 4 Core Pillars Strip */}
      <section aria-label="บทบาทหลักของพาแคร์" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#DCE8E0] rounded-xl p-4 space-y-1.5">
          <div className="flex items-center gap-2 text-[#1B6B4A]">
            <UserCheck className="w-4 h-4 shrink-0" />
            <h2 className="text-sm font-semibold text-[#0F291E]">จัดสรรผู้ดูแลตามอาการ</h2>
          </div>
          <p className="text-xs text-[#4A6357] leading-relaxed">
            เลือกได้ตั้งแต่รับ-ส่งจุดคัดกรอง ผู้ช่วยเดินเรื่อง จนถึงผู้ช่วยพยาบาล Care-Plus
          </p>
        </div>

        <div className="bg-white border border-[#DCE8E0] rounded-xl p-4 space-y-1.5">
          <div className="flex items-center gap-2 text-[#1B6B4A]">
            <Clock className="w-4 h-4 shrink-0" />
            <h2 className="text-sm font-semibold text-[#0F291E]">คาดการณ์คิวและไม้ผลัด</h2>
          </div>
          <p className="text-xs text-[#4A6357] leading-relaxed">
            คำนวณเวลารอคอยแยกรพ.รัฐ-เอกชน พร้อมระบบ Relay Shift ส่งต่อเคสเมื่อคิวยาวเกิน 4 ชม.
          </p>
        </div>

        <div className="bg-white border border-[#DCE8E0] rounded-xl p-4 space-y-1.5">
          <div className="flex items-center gap-2 text-[#1B6B4A]">
            <Stethoscope className="w-4 h-4 shrink-0" />
            <h2 className="text-sm font-semibold text-[#0F291E]">เชื่อมโยงข้อมูลครอบครัว</h2>
          </div>
          <p className="text-xs text-[#4A6357] leading-relaxed">
            เปิดสาย VDO Call 3 นาทีสุดท้ายกับแพทย์ พร้อมสรุปผลเลือด ปรับยา และปฏิทินนัดถัดไป
          </p>
        </div>

        <div className="bg-white border border-[#DCE8E0] rounded-xl p-4 space-y-1.5">
          <div className="flex items-center gap-2 text-[#1B6B4A]">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <h2 className="text-sm font-semibold text-[#0F291E]">มาตรฐานและความคุ้นเคย</h2>
          </div>
          <p className="text-xs text-[#4A6357] leading-relaxed">
            บันทึกโปรไฟล์รู้ใจ (หูตึง/ไม้เท้า/แพ้อาหาร) และจองผู้ดูแลประจำคนเดิมได้ในคลิกเดียว
          </p>
        </div>
      </section>

      {/* Booking & Hospital Time-Estimator Studio */}
      <section id="booking-studio" className="bg-white border border-[#DCE8E0] rounded-2xl p-5 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#EDF4EF] pb-5">
          <div>
            <p className="text-xs font-medium text-[#1B6B4A]">ประเมินเวลาและจับคู่ผู้ดูแล (ค่าประมาณจากข้อมูลตัวอย่าง)</p>
            <h2 className="text-xl sm:text-2xl font-bold text-[#0F291E] mt-1">
              ประเมินเวลารอคอยและจองบริการพาแคร์
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('briefing')}
            className="text-xs font-medium text-[#1B6B4A] hover:underline self-start sm:self-auto min-h-[44px] flex items-center"
          >
            จัดการโปรไฟล์รู้ใจผู้สูงอายุ →
          </button>
        </div>

        {bookingConfirmedBanner && (
          <div
            role="status"
            className="bg-[#EDF4EF] border border-[#1B6B4A]/30 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div className="flex items-center gap-2.5 text-sm font-medium text-[#0F291E]">
              <Check className="w-5 h-5 text-[#1B6B4A] shrink-0" />
              <span>{bookingConfirmedBanner}</span>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('journey')}
              className="px-4 py-2 bg-[#1B6B4A] text-white text-xs font-semibold rounded-lg hover:bg-[#15563B] transition-colors whitespace-nowrap shrink-0"
            >
              ไปหน้าติดตามสถานะ
            </button>
          </div>
        )}

        <form onSubmit={handleConfirmBooking} className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Left 7 cols: Configuration */}
          <div className="lg:col-span-7 space-y-6">
            {/* Step 1: Senior Selection */}
            <div className="space-y-2.5">
              <label htmlFor="senior-select" className="block text-sm font-semibold text-[#0F291E]">
                1. เลือกผู้สูงอายุ (ดึงข้อมูลโปรไฟล์รู้ใจอัตโนมัติ)
              </label>
              <select
                id="senior-select"
                value={selectedSenior?.id ?? ''}
                onChange={(e) => {
                  setSelectedSeniorId(e.target.value);
                  setManualTier(null);
                }}
                className="w-full min-h-[44px] px-3.5 py-2.5 bg-[#F7FAF8] border border-[#DCE8E0] rounded-xl text-sm text-[#0F291E] focus:outline-none focus:ring-2 focus:ring-[#1B6B4A]"
              >
                {seniors.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.age} ปี · {s.relationship} · เขต{s.district})
                  </option>
                ))}
              </select>

              {selectedSenior && (
                <div className="bg-[#F7FAF8] border border-[#DCE8E0] rounded-xl p-3.5 text-xs text-[#4A6357] space-y-1">
                  <p className="font-medium text-[#0F291E]">
                    ข้อมูลก่อนพบแพทย์: {selectedSenior.mobilityAid} · {selectedSenior.hearingNote}
                  </p>
                  <p>
                    โรคประจำตัว: {selectedSenior.chronicConditions.join(', ') || 'ไม่มี'} · ข้อควรระวัง:{' '}
                    {selectedSenior.dietaryAlerts || 'ปกติ'}
                  </p>
                </div>
              )}
            </div>

            {/* Step 2: Hospital & Department */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label htmlFor="hospital-select" className="text-sm font-semibold text-[#0F291E]">
                  2. โรงพยาบาลและแผนกที่นัดตรวจ
                </label>
                <div className="flex items-center gap-1 p-1 bg-[#EDF4EF] rounded-lg" role="group" aria-label="กรองประเภทโรงพยาบาล">
                  {(
                    [
                      { id: 'all', label: 'ทั้งหมด' },
                      { id: 'public', label: 'รพ.รัฐ' },
                      { id: 'private', label: 'รพ.เอกชน' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setHospitalFilter(opt.id);
                        const firstMatch = HOSPITALS.find((h) =>
                          opt.id === 'all' ? true : h.type === opt.id,
                        );
                        if (firstMatch) handleHospitalChange(firstMatch.id);
                      }}
                      className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                        hospitalFilter === opt.id
                          ? 'bg-white text-[#0F291E] shadow-xs'
                          : 'text-[#4A6357] hover:text-[#0F291E]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="hospital-select" className="sr-only">
                    เลือกโรงพยาบาล
                  </label>
                  <select
                    id="hospital-select"
                    value={selectedHospital.id}
                    onChange={(e) => handleHospitalChange(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 py-2.5 bg-[#F7FAF8] border border-[#DCE8E0] rounded-xl text-sm text-[#0F291E] focus:outline-none focus:ring-2 focus:ring-[#1B6B4A]"
                  >
                    {filteredHospitals.map((h) => (
                      <option key={h.id} value={h.id}>
                        {h.name} ({h.type === 'public' ? 'รัฐ' : 'เอกชน'})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="department-select" className="sr-only">
                    เลือกแผนก
                  </label>
                  <select
                    id="department-select"
                    value={selectedDeptObj.name}
                    onChange={(e) => {
                      setSelectedDepartment(e.target.value);
                      setManualTier(null);
                    }}
                    className="w-full min-h-[44px] px-3.5 py-2.5 bg-[#F7FAF8] border border-[#DCE8E0] rounded-xl text-sm text-[#0F291E] focus:outline-none focus:ring-2 focus:ring-[#1B6B4A]"
                  >
                    {selectedHospital.departments.map((d) => (
                      <option key={d.name} value={d.name}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="appt-date" className="block text-xs text-[#4A6357] mb-1">
                    วันนัดหมาย
                  </label>
                  <input
                    id="appt-date"
                    type="date"
                    value={appointmentDate}
                    min={new Date().toISOString().slice(0, 10)}
                    onChange={(e) => { setAppointmentDate(e.target.value); setDateError(null); }}
                    aria-invalid={dateError ? true : undefined}
                    className="w-full min-h-[44px] px-3.5 py-2 bg-[#F7FAF8] border border-[#DCE8E0] rounded-xl text-sm tabular-nums text-[#0F291E] focus:outline-none focus:ring-2 focus:ring-[#1B6B4A]"
                  />
                  {dateError && <p role="alert" className="mt-1 text-sm text-[#B42318]">{dateError}</p>}
                </div>
                <div>
                  <label htmlFor="appt-time" className="block text-xs text-[#4A6357] mb-1">
                    เวลานัดหมาย
                  </label>
                  <input
                    id="appt-time"
                    type="time"
                    value={appointmentTime}
                    onChange={(e) => setAppointmentTime(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 py-2 bg-[#F7FAF8] border border-[#DCE8E0] rounded-xl text-sm tabular-nums text-[#0F291E] focus:outline-none focus:ring-2 focus:ring-[#1B6B4A]"
                  />
                </div>
              </div>
            </div>

            {/* Step 3: Modular Service Matching */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-[#0F291E]">
                  3. เลือกรูปแบบบริการ (Modular Service Matching)
                </span>
                <span className="text-xs text-[#1B6B4A] font-medium">
                  แนะนำอัตโนมัติ: {SERVICE_TIERS.find((t) => t.id === estimate.recommendedTier)?.titleTh}
                </span>
              </div>

              <div className="grid grid-cols-1 gap-3">
                {SERVICE_TIERS.map((tier) => {
                  const isSelected = activeTierId === tier.id;
                  const isRecommended = estimate.recommendedTier === tier.id;
                  return (
                    <button
                      key={tier.id}
                      type="button"
                      onClick={() => setManualTier(tier.id)}
                      className={`text-left p-4 rounded-xl border transition-colors ${
                        isSelected
                          ? 'bg-[#EDF4EF] border-[#1B6B4A] ring-1 ring-[#1B6B4A]'
                          : 'bg-white border-[#DCE8E0] hover:border-[#1B6B4A]/50'
                      }`}
                    >
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <div className="flex items-baseline gap-2">
                          <span className="text-sm font-bold text-[#0F291E]">{tier.titleTh}</span>
                          <span className="text-xs text-[#4A6357]">· {tier.subtitleTh}</span>
                          {isRecommended && (
                            <span className="text-xs font-semibold text-[#1B6B4A]">
                              · เหมาะกับนัดนี้
                            </span>
                          )}
                        </div>
                        <span className="text-sm font-bold tabular-nums text-[#0F291E]">
                          ฿{tier.basePriceTHB.toLocaleString()} / {tier.includedHours} ชม.
                        </span>
                      </div>
                      <p className="text-xs text-[#4A6357] mt-1.5 leading-relaxed">
                        {tier.shortDesc}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Step 4: Caregiver Selection */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label htmlFor="caregiver-select" className="text-sm font-semibold text-[#0F291E]">
                  4. เลือกผู้ดูแล (จัดลำดับผู้ดูแลประจำขึ้นก่อน)
                </label>
                <button
                  type="button"
                  onClick={() => onNavigateTab('caregivers')}
                  className="text-xs text-[#1B6B4A] font-medium hover:underline"
                >
                  ดูประวัติผู้ดูแลทั้งหมด
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {sortedCaregivers.map((cg) => {
                  const isFav = favoriteIds.includes(cg.id);
                  const isPicked = selectedCaregiver?.id === cg.id;
                  return (
                    <button
                      key={cg.id}
                      type="button"
                      onClick={() => setSelectedCaregiverId(cg.id)}
                      className={`text-left p-3 rounded-xl border transition-colors flex flex-col gap-2 ${
                        isPicked
                          ? 'bg-[#EDF4EF] border-[#1B6B4A] ring-1 ring-[#1B6B4A]'
                          : 'bg-white border-[#DCE8E0] hover:border-[#1B6B4A]/50'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <ResilientImage
                          src={cg.avatarUrl}
                          alt={cg.name}
                          className="w-10 h-10 rounded-full object-cover shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-[#0F291E] truncate">
                            {cg.name}
                          </p>
                          <p className="text-[11px] text-[#4A6357] truncate">{cg.roleTitle}</p>
                        </div>
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-[#4A6357] tabular-nums">
                        <span>คะแนน {cg.rating} · {cg.completedTrips} เคส</span>
                        {isFav && (
                          <span className="inline-flex items-center gap-1 text-[#1B6B4A] font-medium">
                            <Heart className="w-3 h-3 fill-[#1B6B4A]" />
                            ประจำ
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right 5 cols: Live Time-Estimator & Checkout Summary */}
          <div className="lg:col-span-5">
            <div className="bg-[#F7FAF8] border border-[#DCE8E0] rounded-2xl p-5 sm:p-6 space-y-5 lg:sticky lg:top-20">
              <div className="space-y-1">
                <p className="text-xs font-medium text-[#1B6B4A]">ผลวิเคราะห์เวลารอคอยล่วงหน้า</p>
                <h3 className="text-lg font-bold text-[#0F291E]">{selectedHospital.name}</h3>
                <p className="text-xs text-[#4A6357]">
                  {selectedHospital.type === 'public' ? 'โรงพยาบาลรัฐ' : 'โรงพยาบาลเอกชน'} ·{' '}
                  {selectedDeptObj.name}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 py-3 border-y border-[#DCE8E0]">
                <div>
                  <p className="text-xs text-[#4A6357]">เวลารอคิวตรวจเฉลี่ย</p>
                  <p className="text-2xl font-bold tabular-nums text-[#0F291E] mt-0.5">
                    {estimate.estimatedWaitMins} นาที
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#4A6357]">รวมระยะเวลาภารกิจทั้งหมด</p>
                  <p className="text-2xl font-bold tabular-nums text-[#1B6B4A] mt-0.5">
                    {estimate.shiftWindowLabel}
                  </p>
                </div>
              </div>

              <div className="space-y-2 text-xs text-[#4A6357] leading-relaxed">
                <p className="font-medium text-[#0F291E]">
                  คำแนะนำจากระบบ: {estimate.recommendationReason}
                </p>
                {estimate.peakAdjusted && (
                  <p>
                    • ช่วงเช้า ({appointmentTime} น.) เป็นช่วงคิวหนาแน่น ระบบเผื่อเวลาจอดและจุดคัดกรองแล้ว
                  </p>
                )}
                {estimate.relayShiftRecommended && (
                  <p className="text-[#92400E] font-medium">
                    • ระยะเวลาเกิน 4 ชั่วโมง: เปิดสิทธิ์ Relay Shift ส่งต่อไม้ผลัดอัตโนมัติโดยไม่มีค่าใช้จ่ายเพิ่มในการเปลี่ยนกะ
                  </p>
                )}
              </div>

              {matchingCarpool && (
                <div className="bg-white border border-[#DCE8E0] rounded-xl p-3.5 space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-0.5">
                      <p className="text-xs font-semibold text-[#0F291E] flex items-center gap-1.5">
                        <Car className="w-4 h-4 text-[#1B6B4A]" />
                        พบเพื่อนร่วมเดินทางไปรพ.เดียวกัน
                      </p>
                      <p className="text-[11px] text-[#4A6357]">
                        {matchingCarpool.pickupZone} · ออกเดินทาง {matchingCarpool.departureTime} น.
                      </p>
                    </div>
                    <label className="inline-flex items-center gap-2 cursor-pointer min-h-[44px]">
                      <input
                        type="checkbox"
                        checked={joinCarpool}
                        onChange={(e) => setJoinCarpool(e.target.checked)}
                        className="w-4 h-4 accent-[#1B6B4A]"
                      />
                      <span className="text-xs font-semibold text-[#1B6B4A] whitespace-nowrap">
                        หารค่ารถ -฿{carpoolSavings}
                      </span>
                    </label>
                  </div>
                </div>
              )}

              <div className="space-y-2 pt-2 border-t border-[#DCE8E0] text-sm">
                <div className="flex justify-between text-[#4A6357]">
                  <span>แพ็กเกจเริ่มต้น ({SERVICE_TIERS.find((t) => t.id === activeTierId)?.titleTh})</span>
                  <span className="tabular-nums">฿{pricing.baseTHB.toLocaleString()}</span>
                </div>
                {pricing.overtimeTHB > 0 && (
                  <div className="flex justify-between text-[#4A6357]">
                    <span>ประมาณการชั่วโมงดูแลเพิ่มเติม</span>
                    <span className="tabular-nums">฿{pricing.overtimeTHB.toLocaleString()}</span>
                  </div>
                )}
                {pricing.carpoolSavingsTHB > 0 && (
                  <div className="flex justify-between text-[#1B6B4A] font-medium">
                    <span>ส่วนลด Hospital Carpool</span>
                    <span className="tabular-nums">-฿{pricing.carpoolSavingsTHB.toLocaleString()}</span>
                  </div>
                )}
                <div className="flex justify-between items-baseline pt-2 border-t border-[#DCE8E0]">
                  <span className="font-bold text-[#0F291E]">ยอดประมาณการสุทธิ</span>
                  <span className="text-2xl font-bold tabular-nums text-[#0F291E]">
                    ฿{pricing.totalTHB.toLocaleString()}
                  </span>
                </div>
              </div>

              <button
                type="submit"
                className="w-full min-h-[48px] px-5 py-3 bg-[#1B6B4A] text-white text-sm font-semibold rounded-xl hover:bg-[#15563B] transition-colors flex items-center justify-center gap-2"
              >
                <Calendar className="w-4 h-4" />
                <span>ยืนยันการจองบริการพาแคร์</span>
              </button>
            </div>
          </div>
        </form>
      </section>
    </div>
  );
}
