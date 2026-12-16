import { useState } from 'react';
import { Award, CalendarCheck, Heart, ShieldCheck } from 'lucide-react';
import { SERVICE_TIERS } from '../data/seedData';
import type { CaregiverProfile } from '../types/phacare';
import { ResilientImage } from './ResilientImage';

interface CaregiversDirectoryViewProps {
  caregivers: CaregiverProfile[];
  favoriteIds: string[];
  onToggleFavorite: (caregiverId: string) => void;
  onBookCaregiver: (caregiverId: string) => void;
}

export function CaregiversDirectoryView({
  caregivers,
  favoriteIds,
  onToggleFavorite,
  onBookCaregiver,
}: CaregiversDirectoryViewProps) {
  const [filter, setFilter] = useState<'all' | 'favorites' | 'care_plus'>('all');

  const visibleCaregivers = caregivers.filter((cg) => {
    if (filter === 'favorites') return favoriteIds.includes(cg.id);
    if (filter === 'care_plus') return cg.supportedTiers.includes('care_plus');
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#1B6B4A]">
            Quality & Trust Assurance · Favorite Caregiver
          </p>
          <h1 className="text-xl sm:text-2xl font-bold text-[#0F291E] mt-0.5">
            ผู้ดูแลมาตรฐานพาแคร์และผู้ดูแลประจำ
          </h1>
          <p className="text-xs text-[#4A6357] mt-1">
            ผู้ดูแลทุกคนผ่านการตรวจประวัติอาชญากรรมและอบรมทักษะการดูแลผู้สูงอายุภาคบังคับ กดบันทึกเป็นคนประจำเพื่อจองซ้ำได้ทันที
          </p>
        </div>

        <div
          className="flex items-center gap-1 p-1 bg-[#EDF4EF] rounded-xl self-start sm:self-auto"
          role="group"
          aria-label="กรองรายชื่อผู้ดูแล"
        >
          {(
            [
              { id: 'all', label: `ทั้งหมด (${caregivers.length})` },
              { id: 'favorites', label: `ผู้ดูแลประจำ (${favoriteIds.length})` },
              { id: 'care_plus', label: 'Care-Plus / พยาบาล' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-3 py-1.5 min-h-[36px] text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                filter === tab.id
                  ? 'bg-white text-[#0F291E] shadow-xs'
                  : 'text-[#4A6357] hover:text-[#0F291E]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {visibleCaregivers.length === 0 ? (
        <div className="bg-white border border-[#DCE8E0] rounded-2xl p-8 text-center space-y-2">
          <p className="text-sm font-semibold text-[#0F291E]">ยังไม่มีผู้ดูแลในรายการผู้ดูแลประจำ</p>
          <p className="text-xs text-[#4A6357]">
            กดปุ่มหัวใจบนการ์ดผู้ดูแลที่ถูกใจ เพื่อเรียกใช้บริการคนเดิมในรอบนัดครั้งถัดไป
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {visibleCaregivers.map((cg) => {
            const isFav = favoriteIds.includes(cg.id);
            return (
              <article
                key={cg.id}
                className="bg-white border border-[#DCE8E0] rounded-2xl p-5 flex flex-col justify-between gap-5"
              >
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <ResilientImage
                        src={cg.avatarUrl}
                        alt={cg.name}
                        className="w-14 h-14 rounded-full object-cover border border-[#DCE8E0] shrink-0"
                      />
                      <div>
                        <h2 className="text-base font-bold text-[#0F291E]">{cg.name}</h2>
                        <p className="text-xs font-medium text-[#1B6B4A]">{cg.roleTitle}</p>
                        <p className="text-[11px] text-[#4A6357] tabular-nums mt-0.5">
                          คะแนน {cg.rating} · {cg.completedTrips} เคส · ประสบการณ์ {cg.experienceYears} ปี
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onToggleFavorite(cg.id)}
                      aria-label={isFav ? `นำ ${cg.name} ออกจากผู้ดูแลประจำ` : `บันทึก ${cg.name} เป็นผู้ดูแลประจำ`}
                      aria-pressed={isFav}
                      className={`min-h-[44px] min-w-[44px] rounded-xl border flex items-center justify-center transition-colors shrink-0 ${
                        isFav
                          ? 'bg-[#EDF4EF] border-[#1B6B4A] text-[#1B6B4A]'
                          : 'bg-white border-[#DCE8E0] text-[#4A6357] hover:text-[#1B6B4A]'
                      }`}
                    >
                      <Heart className={`w-5 h-5 ${isFav ? 'fill-[#1B6B4A]' : ''}`} />
                    </button>
                  </div>

                  <p className="text-xs text-[#4A6357] leading-relaxed">{cg.bio}</p>

                  <div className="space-y-1.5 pt-3 border-t border-[#EDF4EF] text-xs text-[#0F291E]">
                    <p className="flex items-center gap-1.5 font-medium">
                      <ShieldCheck className="w-4 h-4 text-[#1B6B4A] shrink-0" />
                      <span>
                        {cg.criminalCheckVerified ? 'ผ่านตรวจประวัติอาชญากรรมแล้ว' : 'รอตรวจสอบ'}
                      </span>
                    </p>
                    <p className="flex items-center gap-1.5 font-medium">
                      <Award className="w-4 h-4 text-[#1B6B4A] shrink-0" />
                      <span>{cg.qualification}</span>
                    </p>
                    <p className="text-[#4A6357] pt-1">
                      โซนให้บริการ: {cg.zone}
                    </p>
                    <p className="text-[#4A6357]">
                      ความเชี่ยวชาญ: {cg.specialties.join(' · ')}
                    </p>
                    <p className="text-[#4A6357]">
                      ระดับบริการ:{' '}
                      {cg.supportedTiers
                        .map((tid) => SERVICE_TIERS.find((t) => t.id === tid)?.titleTh)
                        .join(' / ')}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onBookCaregiver(cg.id)}
                  className="w-full min-h-[44px] px-4 py-2.5 bg-[#1B6B4A] text-white text-xs font-semibold rounded-xl hover:bg-[#15563B] transition-colors flex items-center justify-center gap-2"
                >
                  <CalendarCheck className="w-4 h-4" />
                  <span>{isFav ? 'จองผู้ดูแลประจำท่านนี้' : 'เลือกจองผู้ดูแลท่านนี้'}</span>
                </button>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
