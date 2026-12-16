import { useState } from 'react';
import { Edit3, Plus, ShieldAlert, UserCheck } from 'lucide-react';
import type { SeniorProfile } from '../types/phacare';
import { validateSeniorProfileInput, type SeniorFormErrors } from '../utils/careEstimator';
import { ResilientImage } from './ResilientImage';

interface SeniorBriefingViewProps {
  seniors: SeniorProfile[];
  onSaveSenior: (senior: SeniorProfile) => void;
}

export function SeniorBriefingView({ seniors, onSaveSenior }: SeniorBriefingViewProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [age, setAge] = useState('75');
  const [relationship, setRelationship] = useState('คุณพ่อ');
  const [district, setDistrict] = useState('');
  const [hearingNote, setHearingNote] = useState('');
  const [mobilityAid, setMobilityAid] = useState('ใช้ไม้เท้า');
  const [chronicInput, setChronicInput] = useState('');
  const [medicationsSummary, setMedicationsSummary] = useState('');
  const [dietaryAlerts, setDietaryAlerts] = useState('');
  const [emergencyContact, setEmergencyContact] = useState('');
  const [errors, setErrors] = useState<SeniorFormErrors>({});
  const [savedMessage, setSavedMessage] = useState<string | null>(null);

  const startCreate = () => {
    setEditingId('new');
    setName('');
    setAge('74');
    setRelationship('คุณแม่');
    setDistrict('');
    setHearingNote('การได้ยินปกติ');
    setMobilityAid('เดินได้เอง (ใช้ไม้เท้าเมื่อเดินไกล)');
    setChronicInput('');
    setMedicationsSummary('');
    setDietaryAlerts('');
    setEmergencyContact('');
    setErrors({});
    setSavedMessage(null);
  };

  const startEdit = (s: SeniorProfile) => {
    setEditingId(s.id);
    setName(s.name);
    setAge(String(s.age));
    setRelationship(s.relationship);
    setDistrict(s.district);
    setHearingNote(s.hearingNote);
    setMobilityAid(s.mobilityAid);
    setChronicInput(s.chronicConditions.join(', '));
    setMedicationsSummary(s.medicationsSummary);
    setDietaryAlerts(s.dietaryAlerts);
    setEmergencyContact(s.emergencyContact);
    setErrors({});
    setSavedMessage(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numericAge = Number(age);
    const validation = validateSeniorProfileInput({
      name,
      age: numericAge,
      district,
      emergencyContact,
    });
    if (Object.keys(validation).length > 0) {
      setErrors(validation);
      return;
    }

    const existing = seniors.find((s) => s.id === editingId);
    const id =
      editingId && editingId !== 'new'
        ? editingId
        : `senior_${Date.now().toString(36)}`;

    const chronicList = chronicInput
      .split(',')
      .map((x) => x.trim())
      .filter(Boolean)
      .slice(0, 10);

    onSaveSenior({
      id,
      ownerId: existing?.ownerId ?? 'demo',
      name: name.trim(),
      age: Math.round(numericAge),
      relationship: relationship.trim() || 'ผู้สูงอายุ',
      district: district.trim(),
      hearingNote: hearingNote.trim() || 'ปกติ',
      mobilityAid: mobilityAid.trim() || 'เดินได้ปกติ',
      chronicConditions: chronicList,
      medicationsSummary: medicationsSummary.trim(),
      dietaryAlerts: dietaryAlerts.trim() || 'ไม่มีข้อห้ามเฉพาะ',
      emergencyContact: emergencyContact.trim(),
      avatarUrl: existing?.avatarUrl,
    });

    setEditingId(null);
    setErrors({});
    setSavedMessage(`บันทึกโปรไฟล์รู้ใจของ ${name.trim()} เรียบร้อยแล้ว`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#1B6B4A]">Pre-visit Briefing</p>
          <h1 className="text-xl sm:text-2xl font-bold text-[#0F291E] mt-0.5">
            โปรไฟล์รู้ใจผู้สูงอายุ
          </h1>
          <p className="text-xs text-[#4A6357] mt-1">
            บันทึกข้อจำกัดทางร่างกาย การสื่อสาร และโรคประจำตัวล่วงหน้า เพื่อให้ผู้ดูแลเตรียมรับมือได้อย่างเหมาะสมตั้งแต่แรกเจอ
          </p>
        </div>

        <button
          type="button"
          onClick={startCreate}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] bg-[#1B6B4A] text-white text-xs font-semibold rounded-xl hover:bg-[#15563B] transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>เพิ่มโปรไฟล์ผู้สูงอายุ</span>
        </button>
      </div>

      {savedMessage && (
        <div role="status" className="bg-[#EDF4EF] border border-[#1B6B4A]/30 rounded-xl p-3.5 text-xs font-medium text-[#0F291E]">
          {savedMessage}
        </div>
      )}

      {editingId && (
        <form
          onSubmit={handleSubmit}
          className="bg-white border border-[#1B6B4A]/40 rounded-2xl p-5 sm:p-6 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-[#EDF4EF] pb-3">
            <h2 className="text-base font-bold text-[#0F291E]">
              {editingId === 'new' ? 'เพิ่มโปรไฟล์รู้ใจใหม่' : 'แก้ไขโปรไฟล์รู้ใจ'}
            </h2>
            <button
              type="button"
              onClick={() => setEditingId(null)}
              className="text-xs text-[#4A6357] hover:text-[#0F291E] min-h-[44px] px-2"
            >
              ยกเลิก
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="sm:col-span-2">
              <label htmlFor="senior-name" className="block text-xs font-semibold text-[#0F291E] mb-1">
                ชื่อ-นามสกุลผู้สูงอายุ *
              </label>
              <input
                id="senior-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="เช่น คุณยายมาลี สุขใจ"
                className="w-full min-h-[44px] px-3 py-2 bg-[#F7FAF8] border border-[#DCE8E0] rounded-xl text-sm text-[#0F291E]"
              />
              {errors.name && <p className="text-xs text-[#B91C1C] mt-1">{errors.name}</p>}
            </div>

            <div>
              <label htmlFor="senior-age" className="block text-xs font-semibold text-[#0F291E] mb-1">
                อายุ (ปี) *
              </label>
              <input
                id="senior-age"
                type="number"
                value={age}
                onChange={(e) => setAge(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 bg-[#F7FAF8] border border-[#DCE8E0] rounded-xl text-sm tabular-nums text-[#0F291E]"
              />
              {errors.age && <p className="text-xs text-[#B91C1C] mt-1">{errors.age}</p>}
            </div>

            <div>
              <label htmlFor="senior-rel" className="block text-xs font-semibold text-[#0F291E] mb-1">
                ความสัมพันธ์
              </label>
              <input
                id="senior-rel"
                type="text"
                value={relationship}
                onChange={(e) => setRelationship(e.target.value)}
                placeholder="เช่น คุณแม่"
                className="w-full min-h-[44px] px-3 py-2 bg-[#F7FAF8] border border-[#DCE8E0] rounded-xl text-sm text-[#0F291E]"
              />
            </div>

            <div>
              <label htmlFor="senior-district" className="block text-xs font-semibold text-[#0F291E] mb-1">
                เขต / อำเภอที่พัก *
              </label>
              <input
                id="senior-district"
                type="text"
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                placeholder="เช่น บางกอกน้อย"
                className="w-full min-h-[44px] px-3 py-2 bg-[#F7FAF8] border border-[#DCE8E0] rounded-xl text-sm text-[#0F291E]"
              />
              {errors.district && <p className="text-xs text-[#B91C1C] mt-1">{errors.district}</p>}
            </div>

            <div>
              <label htmlFor="senior-mobility" className="block text-xs font-semibold text-[#0F291E] mb-1">
                อุปกรณ์ช่วยเดิน / การเคลื่อนไหว
              </label>
              <input
                id="senior-mobility"
                type="text"
                value={mobilityAid}
                onChange={(e) => setMobilityAid(e.target.value)}
                placeholder="เช่น ใช้ไม้เท้า 4 ขา / รถเข็น"
                className="w-full min-h-[44px] px-3 py-2 bg-[#F7FAF8] border border-[#DCE8E0] rounded-xl text-sm text-[#0F291E]"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="senior-hearing" className="block text-xs font-semibold text-[#0F291E] mb-1">
                การสื่อสาร / การได้ยิน / สายตา
              </label>
              <input
                id="senior-hearing"
                type="text"
                value={hearingNote}
                onChange={(e) => setHearingNote(e.target.value)}
                placeholder="เช่น หูตึงข้างซ้าย ต้องพูดช้าๆ ทางด้านขวา"
                className="w-full min-h-[44px] px-3 py-2 bg-[#F7FAF8] border border-[#DCE8E0] rounded-xl text-sm text-[#0F291E]"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="senior-chronic" className="block text-xs font-semibold text-[#0F291E] mb-1">
                โรคประจำตัว (คั่นด้วยเครื่องหมายจุลภาค ,)
              </label>
              <input
                id="senior-chronic"
                type="text"
                value={chronicInput}
                onChange={(e) => setChronicInput(e.target.value)}
                placeholder="เช่น เบาหวาน, ความดันโลหิตสูง, ข้อเข่าเสื่อม"
                className="w-full min-h-[44px] px-3 py-2 bg-[#F7FAF8] border border-[#DCE8E0] rounded-xl text-sm text-[#0F291E]"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="senior-emergency" className="block text-xs font-semibold text-[#0F291E] mb-1">
                ผู้ติดต่อฉุกเฉินและเบอร์โทรศัพท์ *
              </label>
              <input
                id="senior-emergency"
                type="text"
                value={emergencyContact}
                onChange={(e) => setEmergencyContact(e.target.value)}
                placeholder="เช่น คุณนิด (ลูกสาว) 081-234-5678"
                className="w-full min-h-[44px] px-3 py-2 bg-[#F7FAF8] border border-[#DCE8E0] rounded-xl text-sm text-[#0F291E]"
              />
              {errors.emergencyContact && (
                <p className="text-xs text-[#B91C1C] mt-1">{errors.emergencyContact}</p>
              )}
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="senior-meds" className="block text-xs font-semibold text-[#0F291E] mb-1">
                ยาประจำตัวที่พกมาด้วย
              </label>
              <input
                id="senior-meds"
                type="text"
                value={medicationsSummary}
                onChange={(e) => setMedicationsSummary(e.target.value)}
                placeholder="เช่น Metformin 500mg หลังอาหาร"
                className="w-full min-h-[44px] px-3 py-2 bg-[#F7FAF8] border border-[#DCE8E0] rounded-xl text-sm text-[#0F291E]"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="senior-diet" className="block text-xs font-semibold text-[#0F291E] mb-1">
                การแพ้ยา / ข้อห้ามอาหาร
              </label>
              <input
                id="senior-diet"
                type="text"
                value={dietaryAlerts}
                onChange={(e) => setDietaryAlerts(e.target.value)}
                placeholder="เช่น งดอาหารเค็มจัด / แพ้กุ้ง"
                className="w-full min-h-[44px] px-3 py-2 bg-[#F7FAF8] border border-[#DCE8E0] rounded-xl text-sm text-[#0F291E]"
              />
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="submit"
              className="px-5 py-2.5 min-h-[44px] bg-[#1B6B4A] text-white text-xs font-semibold rounded-xl hover:bg-[#15563B] transition-colors"
            >
              บันทึกโปรไฟล์รู้ใจ
            </button>
          </div>
        </form>
      )}

      {/* Profiles Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {seniors.map((s) => (
          <article
            key={s.id}
            className="bg-white border border-[#DCE8E0] rounded-2xl p-5 sm:p-6 space-y-4"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <ResilientImage
                  src={s.avatarUrl}
                  alt={s.name}
                  fallbackLabel={s.relationship}
                  className="w-14 h-14 rounded-full object-cover shrink-0 border border-[#DCE8E0]"
                />
                <div>
                  <h2 className="text-base font-bold text-[#0F291E]">{s.name}</h2>
                  <p className="text-xs text-[#4A6357] tabular-nums mt-0.5">
                    อายุ {s.age} ปี · {s.relationship} · เขต{s.district}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => startEdit(s)}
                aria-label={`แก้ไขโปรไฟล์ ${s.name}`}
                className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[44px] text-xs font-medium text-[#1B6B4A] hover:bg-[#EDF4EF] rounded-lg transition-colors shrink-0"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>แก้ไข</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-2 border-t border-[#EDF4EF]">
              <div className="space-y-1">
                <p className="font-semibold text-[#0F291E] flex items-center gap-1.5">
                  <UserCheck className="w-3.5 h-3.5 text-[#1B6B4A]" />
                  การสื่อสารและการเดิน
                </p>
                <p className="text-[#4A6357] leading-relaxed">{s.hearingNote}</p>
                <p className="text-[#4A6357] leading-relaxed">{s.mobilityAid}</p>
              </div>

              <div className="space-y-1">
                <p className="font-semibold text-[#991B1B] flex items-center gap-1.5">
                  <ShieldAlert className="w-3.5 h-3.5 text-[#B91C1C]" />
                  โรคประจำตัวและข้อห้าม
                </p>
                <p className="text-[#4A6357] leading-relaxed">
                  {s.chronicConditions.length > 0 ? s.chronicConditions.join(' · ') : 'ไม่มีโรคประจำตัว'}
                </p>
                <p className="text-[#4A6357] leading-relaxed">{s.dietaryAlerts}</p>
              </div>
            </div>

            <div className="bg-[#F7FAF8] rounded-xl p-3 text-xs text-[#4A6357] space-y-1">
              <p>
                <strong className="text-[#0F291E]">ยาประจำตัว:</strong>{' '}
                {s.medicationsSummary || 'ไม่ได้ระบุ'}
              </p>
              <p>
                <strong className="text-[#0F291E]">ติดต่อฉุกเฉิน:</strong> {s.emergencyContact}
              </p>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
