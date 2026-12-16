import { useEffect, useState } from 'react';
import {
  ArrowRightLeft,
  CalendarPlus,
  CheckCircle2,
  Clock,
  FileText,
  Mic,
  MicOff,
  PhoneOff,
  RefreshCw,
  Video,
  VideoOff,
} from 'lucide-react';
import type { CareBooking, JourneyStatus } from '../types/phacare';
import { generateDoctorNoteICS } from '../utils/careEstimator';

interface LiveJourneyViewProps {
  bookings: CareBooking[];
  onUpdateBooking: (
    bookingId: string,
    patch: Partial<
      Pick<
        CareBooking,
        | 'status'
        | 'relayActive'
        | 'relayCaregiverName'
        | 'digitalCareNote'
        | 'doctorNoteSummary'
        | 'structuredDoctorNote'
        | 'nextAppointmentDate'
      >
    >,
  ) => void;
}

const TIMELINE_STEPS: { status: JourneyStatus; label: string; hint: string }[] = [
  { status: 'scheduled', label: 'นัดหมายยืนยันแล้ว', hint: 'ผู้ดูแลทบทวนโปรไฟล์รู้ใจเรียบร้อย' },
  { status: 'en_route', label: 'กำลังเดินทางไปรพ.', hint: 'รับผู้สูงอายุจากบ้านอย่างปลอดภัย' },
  { status: 'screening', label: 'คัดกรอง / เจาะเลือด', hint: 'ยื่นบัตรนัด วัดความดัน และตรวจห้องแล็บ' },
  { status: 'waiting_doctor', label: 'รอคิวพบแพทย์', hint: 'นั่งรอเป็นเพื่อนและติดตามคิวหน้าห้องตรวจ' },
  { status: 'in_room', label: 'เข้าพบแพทย์ (VDO Call)', hint: 'เปิดสาย 3 นาทีสุดท้ายให้ลูกหลานซักถามแพทย์' },
  { status: 'completed', label: 'รับยาและส่งกลับบ้าน', hint: 'สรุปคำแนะนำแพทย์และลงปฏิทินวันนัดถัดไป' },
];

export function LiveJourneyView({ bookings, onUpdateBooking }: LiveJourneyViewProps) {
  const [selectedId, setSelectedId] = useState<string>(bookings[0]?.id ?? '');
  const [vdoOpen, setVdoOpen] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(180);
  const [micMuted, setMicMuted] = useState(false);
  const [camOff, setCamOff] = useState(false);

  const activeBooking = bookings.find((b) => b.id === selectedId) ?? bookings[0];

  const [careNoteDraft, setCareNoteDraft] = useState(activeBooking?.digitalCareNote ?? '');
  const [doctorNoteDraft, setDoctorNoteDraft] = useState(activeBooking?.doctorNoteSummary ?? '');
  const [nextApptDraft, setNextApptDraft] = useState(
    activeBooking?.nextAppointmentDate || '2027-03-16',
  );
  const [calendarFeedback, setCalendarFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (activeBooking) {
      setCareNoteDraft(activeBooking.digitalCareNote);
      setDoctorNoteDraft(activeBooking.doctorNoteSummary);
      setNextApptDraft(activeBooking.nextAppointmentDate || '2027-03-16');
    }
  }, [activeBooking?.id]);

  useEffect(() => {
    if (!vdoOpen) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [vdoOpen]);

  if (!activeBooking) {
    return (
      <div className="bg-white border border-[#DCE8E0] rounded-2xl p-8 text-center space-y-3">
        <h2 className="text-lg font-semibold text-[#0F291E]">ยังไม่มีรายการติดตามสถานะ</h2>
        <p className="text-sm text-[#4A6357]">
          เมื่อจองบริการพาแคร์แล้ว สถานะในโรงพยาบาล การส่งต่อไม้ผลัด และบันทึกแพทย์จะแสดงที่นี่
        </p>
      </div>
    );
  }

  const effectiveStatus =
    activeBooking.status === 'relay_handoff' ? 'waiting_doctor' : activeBooking.status;
  const currentStepIndex = Math.max(
    0,
    TIMELINE_STEPS.findIndex((s) => s.status === effectiveStatus),
  );

  const handleAdvanceStatus = () => {
    const nextStep = TIMELINE_STEPS[Math.min(TIMELINE_STEPS.length - 1, currentStepIndex + 1)];
    if (!nextStep || activeBooking.status === 'completed') return;
    onUpdateBooking(activeBooking.id, {
      status: nextStep.status,
      digitalCareNote: careNoteDraft || activeBooking.digitalCareNote,
    });
  };

  const handleTriggerRelayShift = () => {
    if (activeBooking.status === 'completed') return;
    const handoffNote = `${careNoteDraft}\n[Relay Shift] ส่งต่อไม้ผลัดให้ ${activeBooking.relayCaregiverName} รับช่วงดูแลต่อหน้าห้องตรวจเรียบร้อยแล้ว`;
    setCareNoteDraft(handoffNote);
    onUpdateBooking(activeBooking.id, {
      status: 'relay_handoff',
      relayActive: true,
      digitalCareNote: handoffNote.slice(0, 400),
    });
  };

  const handleSaveDoctorSummary = (e: React.FormEvent) => {
    e.preventDefault();
    if (activeBooking.status === 'completed') return;
    onUpdateBooking(activeBooking.id, {
      status: 'completed',
      doctorNoteSummary: doctorNoteDraft.slice(0, 600),
      nextAppointmentDate: nextApptDraft,
    });
  };

  const handleDownloadICS = () => {
    const ics = generateDoctorNoteICS({
      seniorName: activeBooking.seniorName,
      hospitalName: activeBooking.hospitalName,
      department: activeBooking.department,
      nextAppointmentDate: nextApptDraft || '2027-03-16',
      nextAppointmentTime: activeBooking.structuredDoctorNote?.nextAppointmentTime || '08:30',
      summary: doctorNoteDraft || activeBooking.doctorNoteSummary,
    });
    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `phacare-appointment-${nextApptDraft}.ics`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setCalendarFeedback(`บันทึกวันนัดครั้งถัดไป (${nextApptDraft}) ลงปฏิทินเรียบร้อยแล้ว`);
  };

  const minsDisplay = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secsDisplay = String(secondsLeft % 60).padStart(2, '0');

  return (
    <div className="space-y-6">
      {/* Booking switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#1B6B4A]">สื่อสารกับครอบครัว</p>
          <h1 className="text-xl sm:text-2xl font-bold text-[#0F291E] mt-0.5">
            ติดตามสถานะการพาไปโรงพยาบาล
          </h1>
        </div>
        {bookings.length > 1 && (
          <select
            aria-label="เลือกเคสที่ต้องการติดตาม"
            value={activeBooking.id}
            onChange={(e) => setSelectedId(e.target.value)}
            className="min-h-[44px] px-3.5 py-2 bg-white border border-[#DCE8E0] rounded-xl text-sm text-[#0F291E]"
          >
            {bookings.map((b) => (
              <option key={b.id} value={b.id}>
                {b.seniorName} · {b.hospitalName} ({b.appointmentDate})
              </option>
            ))}
          </select>
        )}
      </div>

      {/* Case Summary Header */}
      <div className="bg-white border border-[#DCE8E0] rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#EDF4EF] pb-4">
          <div className="space-y-1">
            <h2 className="text-lg font-bold text-[#0F291E]">
              {activeBooking.seniorName} — {activeBooking.hospitalName}
            </h2>
            <p className="text-xs text-[#4A6357] tabular-nums">
              {activeBooking.department} · นัดวันที่ {activeBooking.appointmentDate} เวลา{' '}
              {activeBooking.appointmentTime} น. · ผู้ดูแลปัจจุบัน:{' '}
              <strong className="text-[#0F291E]">
                {activeBooking.relayActive
                  ? `${activeBooking.relayCaregiverName} (รับไม้ผลัดต่อ)`
                  : activeBooking.caregiverName}
              </strong>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                setSecondsLeft(180);
                setVdoOpen(true);
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] bg-[#1B6B4A] text-white text-xs font-semibold rounded-xl hover:bg-[#15563B] transition-colors whitespace-nowrap shrink-0"
            >
              <Video className="w-4 h-4" />
              <span>เปิด VDO Call 3 นาทีสุดท้าย</span>
            </button>

            {activeBooking.status !== 'completed' && (
              <button
                type="button"
                onClick={handleAdvanceStatus}
                className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] bg-[#EDF4EF] text-[#0F291E] text-xs font-semibold rounded-xl hover:bg-[#DCE8E0] transition-colors whitespace-nowrap shrink-0"
              >
                <RefreshCw className="w-4 h-4" />
                <span>อัปเดตขั้นตอนถัดไป</span>
              </button>
            )}
          </div>
        </div>

        {/* Visual Timeline */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          {TIMELINE_STEPS.map((step, idx) => {
            const done = idx < currentStepIndex || activeBooking.status === 'completed';
            const current = idx === currentStepIndex && activeBooking.status !== 'completed';
            return (
              <div
                key={step.status}
                className={`p-3.5 rounded-xl border ${
                  current
                    ? 'bg-[#EDF4EF] border-[#1B6B4A]'
                    : done
                      ? 'bg-[#F7FAF8] border-[#DCE8E0]'
                      : 'bg-white border-[#EDF4EF] opacity-70'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-mono tabular-nums text-[#4A6357]">
                    0{idx + 1}
                  </span>
                  {done ? (
                    <CheckCircle2 className="w-4 h-4 text-[#1B6B4A]" />
                  ) : current ? (
                    <Clock className="w-4 h-4 text-[#1B6B4A]" />
                  ) : null}
                </div>
                <p className="text-xs font-semibold text-[#0F291E] mt-2">{step.label}</p>
                <p className="text-[11px] text-[#4A6357] mt-1 leading-relaxed">{step.hint}</p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Relay Shift + Digital Care Note & Doctor Note Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Relay Shift & Digital Care Note */}
        <div className="lg:col-span-6 space-y-5">
          <div className="bg-white border border-[#DCE8E0] rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-[#92400E]">
                  Relay Shift · ระบบส่งต่อไม้ผลัดเมื่อคิวยาวเกินคาด
                </p>
                <h3 className="text-base font-bold text-[#0F291E] mt-1">
                  {activeBooking.relayActive
                    ? 'ส่งต่อไม้ผลัดเรียบร้อยแล้ว (ต่อเนื่องไร้รอยต่อ)'
                    : 'การจัดการเวลารอคอยและการเปลี่ยนกะ'}
                </h3>
              </div>
              <ArrowRightLeft className="w-5 h-5 text-[#92400E] shrink-0" />
            </div>

            <p className="text-xs text-[#4A6357] leading-relaxed">
              คาดการณ์เวลารวมของภารกิจนี้{' '}
              <strong className="tabular-nums text-[#0F291E]">
                {activeBooking.estimatedTotalMins} นาที
              </strong>{' '}
              หากคิวโรงพยาบาลรัฐยาวเกิน 4 ชั่วโมง ระบบจะแจ้งเตือนล่วงหน้า 30 นาที
              เพื่อส่งต่อเคสและ Digital Care Note ให้ผู้ดูแลโซนใกล้เคียงมารับช่วงต่อ
            </p>

            {!activeBooking.relayActive && activeBooking.status !== 'completed' ? (
              <button
                type="button"
                onClick={handleTriggerRelayShift}
                className="w-full min-h-[44px] px-4 py-2.5 bg-[#FEF3C7] text-[#92400E] border border-[#F59E0B]/40 text-xs font-semibold rounded-xl hover:bg-[#FDE68A]/70 transition-colors"
              >
                จำลองคิวยาวเกินคาด: ส่งต่อไม้ผลัดให้ {activeBooking.relayCaregiverName}
              </button>
            ) : (
              <div className="p-3.5 rounded-xl bg-[#EDF4EF] text-xs text-[#0F291E] font-medium">
                ผู้ดูแลรับไม้ผลัด: {activeBooking.relayCaregiverName} · รับทราบข้อมูล Digital Care Note
                ทั้งหมดแล้ว
              </div>
            )}

            <div className="space-y-2 pt-2 border-t border-[#EDF4EF]">
              <label htmlFor="digital-care-note" className="block text-xs font-semibold text-[#0F291E]">
                บันทึกสถานะการตรวจ (Digital Care Note สำหรับครอบครัว & ผู้ดูแลผลัดถัดไป)
              </label>
              <textarea
                id="digital-care-note"
                rows={4}
                value={careNoteDraft}
                disabled={activeBooking.status === 'completed'}
                onChange={(e) => setCareNoteDraft(e.target.value)}
                className="w-full p-3 bg-[#F7FAF8] border border-[#DCE8E0] rounded-xl text-xs text-[#0F291E] leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#1B6B4A]"
              />
              {activeBooking.status !== 'completed' && (
                <button
                  type="button"
                  onClick={() =>
                    onUpdateBooking(activeBooking.id, {
                      digitalCareNote: careNoteDraft.slice(0, 400),
                    })
                  }
                  className="px-4 py-2 bg-[#EDF4EF] text-[#0F291E] text-xs font-semibold rounded-lg hover:bg-[#DCE8E0] transition-colors"
                >
                  อัปเดตบันทึก Digital Care Note
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Right: Doctor's Note Summary & Auto Calendar */}
        <div className="lg:col-span-6">
          <form
            onSubmit={handleSaveDoctorSummary}
            className="bg-white border border-[#DCE8E0] rounded-2xl p-5 sm:p-6 space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-[#1B6B4A]">Doctor&apos;s Note Summary</p>
                <h3 className="text-base font-bold text-[#0F291E] mt-1">
                  สรุปคำวินิจฉัย ผลเลือด การปรับยา และวันนัดถัดไป
                </h3>
              </div>
              <FileText className="w-5 h-5 text-[#1B6B4A] shrink-0" />
            </div>

            {activeBooking.structuredDoctorNote && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-[#F7FAF8] border border-[#DCE8E0] space-y-1">
                  <p className="font-semibold text-[#0F291E]">ผลตรวจเลือด / ค่าไต</p>
                  <p className="text-[#4A6357] leading-relaxed">
                    {activeBooking.structuredDoctorNote.bloodResultSummary}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-[#F7FAF8] border border-[#DCE8E0] space-y-1">
                  <p className="font-semibold text-[#0F291E]">การปรับยา</p>
                  <p className="text-[#4A6357] leading-relaxed">
                    {activeBooking.structuredDoctorNote.medicationAdjustment}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-[#F7FAF8] border border-[#DCE8E0] space-y-1 sm:col-span-2">
                  <p className="font-semibold text-[#991B1B]">ข้อห้ามอาหารและการดูแลต่อเนื่อง</p>
                  <p className="text-[#4A6357] leading-relaxed">
                    {activeBooking.structuredDoctorNote.dietaryRestrictions} ·{' '}
                    {activeBooking.structuredDoctorNote.doctorAdvice}
                  </p>
                </div>
              </div>
            )}

            <div className="space-y-2">
              <label htmlFor="doctor-summary-text" className="block text-xs font-semibold text-[#0F291E]">
                สรุปคำแนะนำแพทย์ฉบับครอบครัว
              </label>
              <textarea
                id="doctor-summary-text"
                rows={3}
                value={doctorNoteDraft}
                disabled={activeBooking.status === 'completed'}
                onChange={(e) => setDoctorNoteDraft(e.target.value)}
                className="w-full p-3 bg-[#F7FAF8] border border-[#DCE8E0] rounded-xl text-xs text-[#0F291E] leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#1B6B4A]"
              />
            </div>

            <div className="flex flex-col sm:flex-row sm:items-end gap-3 pt-1">
              <div className="flex-1">
                <label htmlFor="next-appt-date" className="block text-xs font-semibold text-[#0F291E] mb-1">
                  วันนัดพบแพทย์ครั้งถัดไป
                </label>
                <input
                  id="next-appt-date"
                  type="date"
                  value={nextApptDraft}
                  disabled={activeBooking.status === 'completed'}
                  onChange={(e) => setNextApptDraft(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 bg-[#F7FAF8] border border-[#DCE8E0] rounded-xl text-sm tabular-nums text-[#0F291E]"
                />
              </div>

              <button
                type="button"
                onClick={handleDownloadICS}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] bg-[#EDF4EF] text-[#1B6B4A] text-xs font-semibold rounded-xl hover:bg-[#DCE8E0] transition-colors whitespace-nowrap shrink-0"
              >
                <CalendarPlus className="w-4 h-4" />
                <span>ลงปฏิทินอัตโนมัติ (.ics)</span>
              </button>

              {activeBooking.status !== 'completed' && (
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] bg-[#1B6B4A] text-white text-xs font-semibold rounded-xl hover:bg-[#15563B] transition-colors whitespace-nowrap shrink-0"
                >
                  <span>บันทึกสรุป & จบภารกิจ</span>
                </button>
              )}
            </div>

            {calendarFeedback && (
              <p role="status" className="text-xs font-medium text-[#1B6B4A]">
                {calendarFeedback}
              </p>
            )}
          </form>
        </div>
      </div>

      {/* In-Room 3-Minute VDO Call Modal */}
      {vdoOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="vdo-modal-title"
          className="fixed inset-0 z-50 bg-[#0F291E]/60 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white border border-[#DCE8E0] rounded-2xl max-w-lg w-full p-5 sm:p-6 space-y-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-[#1B6B4A]">ตัวอย่างหน้าจอ VDO Call (ยังไม่เชื่อมต่อวิดีโอจริง)</p>
                <h3 id="vdo-modal-title" className="text-lg font-bold text-[#0F291E]">
                  ห้องตรวจ {activeBooking.department}
                </h3>
              </div>
              <span className="font-mono text-lg font-bold tabular-nums px-3 py-1 bg-[#EDF4EF] text-[#1B6B4A] rounded-lg">
                {minsDisplay}:{secsDisplay}
              </span>
            </div>

            <div className="bg-[#0F291E] text-white rounded-xl p-5 space-y-3">
              <p className="text-xs text-[#A7F3D0]">
                {camOff
                  ? 'ปิดกล้องฝั่งครอบครัวแล้ว (ฟังเสียงแพทย์ชัดเจน)'
                  : 'โหมดสาธิต: ยังไม่มีการส่งภาพ/เสียงจริง — ใช้ดูหน้าจอและรายการคำถามที่ควรถามแพทย์'}
              </p>
              <div className="bg-white/10 rounded-lg p-3 text-xs space-y-1.5">
                <p className="font-semibold text-white">ประเด็นแนะนำให้ซักถามแพทย์:</p>
                <p>1. ผลเลือดรอบนี้เทียบกับ 3 เดือนก่อนเป็นอย่างไรบ้างคะ</p>
                <p>2. ยาความดันและเบาหวานมีการปรับขนาดหรือมีข้อห้ามอาหารเพิ่มเติมไหมคะ</p>
                <p>3. อาการเวียนศีรษะช่วงเช้าควรเฝ้าระวังจุดใดเป็นพิเศษ</p>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  aria-pressed={!micMuted}
                  onClick={() => setMicMuted((m) => !m)}
                  className="min-h-[44px] min-w-[44px] px-3 rounded-xl border border-[#DCE8E0] bg-[#F7FAF8] text-[#0F291E] flex items-center gap-1.5 text-xs font-medium"
                >
                  {micMuted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                  <span>{micMuted ? 'ไมค์ปิดอยู่' : 'ไมค์เปิดอยู่'}</span>
                </button>
                <button
                  type="button"
                  aria-pressed={!camOff}
                  onClick={() => setCamOff((c) => !c)}
                  className="min-h-[44px] min-w-[44px] px-3 rounded-xl border border-[#DCE8E0] bg-[#F7FAF8] text-[#0F291E] flex items-center gap-1.5 text-xs font-medium"
                >
                  {camOff ? <VideoOff className="w-4 h-4" /> : <Video className="w-4 h-4" />}
                  <span>{camOff ? 'กล้องปิดอยู่' : 'กล้องเปิดอยู่'}</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => setVdoOpen(false)}
                className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] bg-[#991B1B] text-white text-xs font-semibold rounded-xl hover:bg-[#7F1D1D] transition-colors"
              >
                <PhoneOff className="w-4 h-4" />
                <span>วางสายและสรุปบันทึก</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
