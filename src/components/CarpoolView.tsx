import { useState } from 'react';
import { Car, Plus, Users } from 'lucide-react';
import { HOSPITALS } from '../data/seedData';
import type { CarpoolRide } from '../types/phacare';
import { calculateCarpoolSplit } from '../utils/careEstimator';

interface CarpoolViewProps {
  carpools: CarpoolRide[];
  currentUid: string;
  onToggleJoinCarpool: (carpoolId: string) => void;
  onCreateCarpool: (ride: Omit<CarpoolRide, 'id' | 'ownerId' | 'participantUids' | 'isOpen'>) => void;
}

export function CarpoolView({
  carpools,
  currentUid,
  onToggleJoinCarpool,
  onCreateCarpool,
}: CarpoolViewProps) {
  const [hospitalFilter, setHospitalFilter] = useState<string>('all');
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [district, setDistrict] = useState('บางกอกน้อย');
  const [pickupZone, setPickupZone] = useState('');
  const [hospitalName, setHospitalName] = useState(HOSPITALS[0].name);
  const [rideDate, setRideDate] = useState('2026-12-22');
  const [departureTime, setDepartureTime] = useState('07:00');
  const [baseFareTHB, setBaseFareTHB] = useState('380');
  const [maxSeats, setMaxSeats] = useState('3');
  const [formError, setFormError] = useState<string | null>(null);

  const visibleRides = carpools.filter((ride) =>
    hospitalFilter === 'all' ? true : ride.hospitalName === hospitalFilter,
  );

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pickupZone.trim() || !district.trim()) {
      setFormError('กรุณาระบุเขตและจุดนัดพบในชุมชน');
      return;
    }
    onCreateCarpool({
      district: district.trim(),
      pickupZone: pickupZone.trim(),
      hospitalName,
      rideDate,
      departureTime,
      baseFareTHB: Math.max(150, Number(baseFareTHB) || 360),
      maxSeats: Math.min(4, Math.max(2, Number(maxSeats) || 3)),
      seatsTaken: 1,
      companionSummary: 'ผู้สูงอายุ 1 ท่าน (เปิดรับเพื่อนร่วมทางโซนใกล้เคียง)',
    });
    setPickupZone('');
    setFormError(null);
    setShowCreateForm(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#1B6B4A]">
            Hospital Carpool / Community Ride-Sharing
          </p>
          <h1 className="text-xl sm:text-2xl font-bold text-[#0F291E] mt-0.5">
            เดินทางไปโรงพยาบาลร่วมกันในชุมชน
          </h1>
          <p className="text-xs text-[#4A6357] mt-1">
            จับคู่ผู้สูงอายุที่อาศัยอยู่ในละแวกใกล้เคียงและมีนัดตรวจโรงพยาบาลเดียวกัน เพื่อเดินทางร่วมกันอย่างอบอุ่นและช่วยหารค่าเดินทางให้ถูกลง
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowCreateForm((v) => !v)}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] bg-[#1B6B4A] text-white text-xs font-semibold rounded-xl hover:bg-[#15563B] transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>{showCreateForm ? 'ปิดฟอร์มเปิดรอบรถ' : 'เปิดรอบเดินทางร่วมกัน'}</span>
        </button>
      </div>

      {showCreateForm && (
        <form
          onSubmit={handleCreateSubmit}
          className="bg-white border border-[#1B6B4A]/40 rounded-2xl p-5 sm:p-6 space-y-4"
        >
          <h2 className="text-base font-bold text-[#0F291E]">สร้างรอบ Hospital Carpool ใหม่</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label htmlFor="cp-hospital" className="block text-xs font-semibold text-[#0F291E] mb-1">
                โรงพยาบาลปลายทาง
              </label>
              <select
                id="cp-hospital"
                value={hospitalName}
                onChange={(e) => setHospitalName(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 bg-[#F7FAF8] border border-[#DCE8E0] rounded-xl text-sm text-[#0F291E]"
              >
                {HOSPITALS.map((h) => (
                  <option key={h.id} value={h.name}>
                    {h.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="cp-district" className="block text-xs font-semibold text-[#0F291E] mb-1">
                เขตต้นทาง *
              </label>
              <input
                id="cp-district"
                type="text"
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 bg-[#F7FAF8] border border-[#DCE8E0] rounded-xl text-sm text-[#0F291E]"
              />
            </div>

            <div>
              <label htmlFor="cp-zone" className="block text-xs font-semibold text-[#0F291E] mb-1">
                จุดนัดพบ / เส้นทางผ่าน *
              </label>
              <input
                id="cp-zone"
                type="text"
                value={pickupZone}
                onChange={(e) => setPickupZone(e.target.value)}
                placeholder="เช่น ซอยจรัญฯ 35 – แยกพรานนก"
                className="w-full min-h-[44px] px-3 py-2 bg-[#F7FAF8] border border-[#DCE8E0] rounded-xl text-sm text-[#0F291E]"
              />
            </div>

            <div>
              <label htmlFor="cp-date" className="block text-xs font-semibold text-[#0F291E] mb-1">
                วันที่เดินทาง
              </label>
              <input
                id="cp-date"
                type="date"
                value={rideDate}
                onChange={(e) => setRideDate(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 bg-[#F7FAF8] border border-[#DCE8E0] rounded-xl text-sm tabular-nums text-[#0F291E]"
              />
            </div>

            <div>
              <label htmlFor="cp-time" className="block text-xs font-semibold text-[#0F291E] mb-1">
                เวลาออกเดินทาง
              </label>
              <input
                id="cp-time"
                type="time"
                value={departureTime}
                onChange={(e) => setDepartureTime(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 bg-[#F7FAF8] border border-[#DCE8E0] rounded-xl text-sm tabular-nums text-[#0F291E]"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="cp-fare" className="block text-xs font-semibold text-[#0F291E] mb-1">
                  ค่ารถเหมา (฿)
                </label>
                <input
                  id="cp-fare"
                  type="number"
                  value={baseFareTHB}
                  onChange={(e) => setBaseFareTHB(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 bg-[#F7FAF8] border border-[#DCE8E0] rounded-xl text-sm tabular-nums text-[#0F291E]"
                />
              </div>
              <div>
                <label htmlFor="cp-seats" className="block text-xs font-semibold text-[#0F291E] mb-1">
                  รับสูงสุด (ท่าน)
                </label>
                <select
                  id="cp-seats"
                  value={maxSeats}
                  onChange={(e) => setMaxSeats(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 bg-[#F7FAF8] border border-[#DCE8E0] rounded-xl text-sm tabular-nums text-[#0F291E]"
                >
                  <option value="2">2 ท่าน</option>
                  <option value="3">3 ท่าน</option>
                  <option value="4">4 ท่าน</option>
                </select>
              </div>
            </div>
          </div>

          {formError && <p className="text-xs text-[#B91C1C]">{formError}</p>}

          <div className="flex justify-end">
            <button
              type="submit"
              className="px-5 py-2.5 min-h-[44px] bg-[#1B6B4A] text-white text-xs font-semibold rounded-xl hover:bg-[#15563B] transition-colors"
            >
              ประกาศรอบเดินทาง
            </button>
          </div>
        </form>
      )}

      {/* Filter bar */}
      <div className="flex flex-wrap items-center gap-2">
        <label htmlFor="carpool-hospital-filter" className="text-xs font-medium text-[#4A6357]">
          กรองตามโรงพยาบาล:
        </label>
        <select
          id="carpool-hospital-filter"
          value={hospitalFilter}
          onChange={(e) => setHospitalFilter(e.target.value)}
          className="min-h-[44px] px-3.5 py-2 bg-white border border-[#DCE8E0] rounded-xl text-xs font-medium text-[#0F291E]"
        >
          <option value="all">ทุกโรงพยาบาล ({carpools.length} รอบ)</option>
          {HOSPITALS.map((h) => (
            <option key={h.id} value={h.name}>
              {h.name}
            </option>
          ))}
        </select>
      </div>

      {/* Rides Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {visibleRides.map((ride) => {
          const joined = ride.participantUids.includes(currentUid);
          const isFull = ride.seatsTaken >= ride.maxSeats && !joined;
          const currentSplit = calculateCarpoolSplit(ride.baseFareTHB, ride.seatsTaken);
          const projectedSeats = joined
            ? ride.seatsTaken
            : Math.min(ride.maxSeats, ride.seatsTaken + 1);
          const projectedSplit = calculateCarpoolSplit(ride.baseFareTHB, projectedSeats);

          return (
            <article
              key={ride.id}
              className="bg-white border border-[#DCE8E0] rounded-2xl p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-medium text-[#1B6B4A]">
                      เขต{ride.district} · {ride.rideDate}
                    </p>
                    <h2 className="text-base font-bold text-[#0F291E] mt-0.5">
                      {ride.hospitalName}
                    </h2>
                  </div>
                  <Car className="w-5 h-5 text-[#1B6B4A] shrink-0" />
                </div>

                <div className="text-xs text-[#4A6357] space-y-1">
                  <p className="font-medium text-[#0F291E]">จุดนัดรับ: {ride.pickupZone}</p>
                  <p className="tabular-nums">เวลาออกเดินทาง: {ride.departureTime} น.</p>
                  <p>{ride.companionSummary}</p>
                </div>

                <div className="bg-[#F7FAF8] border border-[#DCE8E0] rounded-xl p-3.5 grid grid-cols-2 gap-3">
                  <div>
                    <p className="text-[11px] text-[#4A6357]">ที่นั่งร่วมเดินทาง</p>
                    <p className="text-base font-bold tabular-nums text-[#0F291E] flex items-center gap-1.5 mt-0.5">
                      <Users className="w-4 h-4 text-[#1B6B4A]" />
                      <span>
                        {ride.seatsTaken} / {ride.maxSeats} ท่าน
                      </span>
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-[#4A6357]">
                      {joined ? 'ค่าหารปัจจุบัน/ท่าน' : 'หารเมื่อคุณร่วมทาง'}
                    </p>
                    <p className="text-base font-bold tabular-nums text-[#1B6B4A] mt-0.5">
                      ฿{(joined ? currentSplit : projectedSplit).perPersonTHB.toLocaleString()}
                      <span className="text-[11px] font-medium text-[#4A6357] ml-1">
                        (-{(joined ? currentSplit : projectedSplit).savingsPercent}%)
                      </span>
                    </p>
                  </div>
                </div>
              </div>

              <button
                type="button"
                disabled={isFull}
                onClick={() => onToggleJoinCarpool(ride.id)}
                className={`w-full min-h-[44px] px-4 py-2.5 text-xs font-semibold rounded-xl transition-colors ${
                  joined
                    ? 'bg-[#EDF4EF] text-[#0F291E] border border-[#1B6B4A]/40 hover:bg-[#DCE8E0]'
                    : isFull
                      ? 'bg-[#EDF4EF] text-[#4A6357] cursor-not-allowed'
                      : 'bg-[#1B6B4A] text-white hover:bg-[#15563B]'
                }`}
              >
                {joined
                  ? 'ร่วมเดินทางแล้ว (กดเพื่อยกเลิก)'
                  : isFull
                    ? 'ที่นั่งเต็มแล้ว'
                    : 'ขอร่วมเดินทาง & หารค่าใช้จ่าย'}
              </button>
            </article>
          );
        })}
      </div>
    </div>
  );
}
