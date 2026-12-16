import { useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  Activity,
  Car,
  Heart,
  Home,
  LogIn,
  LogOut,
  UserRound,
} from 'lucide-react';
import {
  CAREGIVERS,
  INITIAL_BOOKINGS,
  INITIAL_CARPOOLS,
  INITIAL_SENIORS,
} from './data/seedData';
import type { CareBooking, CarpoolRide, SeniorProfile } from './types/phacare';
import {
  auth,
  createBookingInFirestore,
  fetchUserBookings,
  fetchUserFavorites,
  fetchUserSeniors,
  subscribeUserBookings,
  saveSeniorToFirestore,
  saveUserFavorites,
  signInWithGoogle,
  signOutUser,
  testFirestoreConnection,
  updateBookingInFirestore,
} from './services/firebaseClient';
import { BookingAndEstimatorView } from './components/BookingAndEstimatorView';
import { LiveJourneyView } from './components/LiveJourneyView';
import { SeniorBriefingView } from './components/SeniorBriefingView';
import { CaregiversDirectoryView } from './components/CaregiversDirectoryView';
import { CarpoolView } from './components/CarpoolView';

type TabId = 'home' | 'journey' | 'briefing' | 'caregivers' | 'carpool';

const STORAGE_KEYS = {
  seniors: 'phacare_seniors_v1',
  bookings: 'phacare_bookings_v1',
  favorites: 'phacare_favorites_v1',
  carpools: 'phacare_carpools_v1',
};

function readLocalStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [activeTab, setActiveTab] = useState<TabId>('home');
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  const [seniors, setSeniors] = useState<SeniorProfile[]>(() =>
    readLocalStorage(STORAGE_KEYS.seniors, INITIAL_SENIORS),
  );
  const [bookings, setBookings] = useState<CareBooking[]>(() =>
    readLocalStorage(STORAGE_KEYS.bookings, INITIAL_BOOKINGS),
  );
  const [favoriteIds, setFavoriteIds] = useState<string[]>(() =>
    readLocalStorage(STORAGE_KEYS.favorites, ['cg_napa']),
  );
  const [carpools, setCarpools] = useState<CarpoolRide[]>(() =>
    readLocalStorage(STORAGE_KEYS.carpools, INITIAL_CARPOOLS),
  );
  const [preselectedCaregiverId, setPreselectedCaregiverId] = useState<string | undefined>(
    undefined,
  );

  // Persist locally so journeys stay consistent across reloads even before signing in
  useEffect(() => {
    window.localStorage.setItem(STORAGE_KEYS.seniors, JSON.stringify(seniors));
  }, [seniors]);

  useEffect(() => {
    window.localStorage.setItem(STORAGE_KEYS.bookings, JSON.stringify(bookings));
  }, [bookings]);

  useEffect(() => {
    window.localStorage.setItem(STORAGE_KEYS.favorites, JSON.stringify(favoriteIds));
  }, [favoriteIds]);

  useEffect(() => {
    window.localStorage.setItem(STORAGE_KEYS.carpools, JSON.stringify(carpools));
  }, [carpools]);

  const seniorsRef = useRef(seniors);
  const bookingsRef = useRef(bookings);
  seniorsRef.current = seniors;
  bookingsRef.current = bookings;
  const [syncError, setSyncError] = useState<string | null>(null);

  // Startup Firestore connectivity check & Auth state listener
  useEffect(() => {
    testFirestoreConnection();
    let unsubBookings: (() => void) | null = null;
    const unsubAuth = onAuthStateChanged(auth, async (nextUser) => {
      unsubBookings?.();
      unsubBookings = null;
      setUser(nextUser);
      if (!nextUser) return;
      try {
        const [remoteFavs, remoteSeniors] = await Promise.all([
          fetchUserFavorites(nextUser.uid),
          fetchUserSeniors(nextUser.uid),
        ]);
        if (remoteFavs !== null) setFavoriteIds(remoteFavs);

        // Upload items created before sign-in (seed samples are skipped), then merge by id
        const seedSeniorIds = new Set(INITIAL_SENIORS.map((x) => x.id));
        const seedBookingIds = new Set(INITIAL_BOOKINGS.map((x) => x.id));
        const remoteSeniorIds = new Set(remoteSeniors.map((x) => x.id));
        const localSeniors = seniorsRef.current.filter(
          (x) => !seedSeniorIds.has(x.id) && !remoteSeniorIds.has(x.id),
        );
        await Promise.all(localSeniors.map((x) => saveSeniorToFirestore(x, nextUser.uid)));
        const mergedSeniors = [
          ...localSeniors.map((x) => ({ ...x, ownerId: nextUser.uid })),
          ...remoteSeniors,
        ];
        if (mergedSeniors.length > 0) setSeniors(mergedSeniors);

        const remoteBookings = await fetchUserBookings(nextUser.uid);
        const remoteBookingIds = new Set(remoteBookings.map((x) => x.id));
        const localBookings = bookingsRef.current.filter(
          (x) => !seedBookingIds.has(x.id) && !remoteBookingIds.has(x.id),
        );
        await Promise.all(
          localBookings.map((x) => createBookingInFirestore(x, nextUser.uid)),
        );

        unsubBookings = subscribeUserBookings(
          nextUser.uid,
          (remote) => {
            if (remote.length > 0) setBookings(remote);
          },
          (err) => {
            console.error('Booking listener failed', err);
            setSyncError('เชื่อมต่อข้อมูลสถานะแบบสดไม่สำเร็จ ข้อมูลที่เห็นอาจไม่เป็นปัจจุบัน');
          },
        );
      } catch (err) {
        console.error('Failed to load user records from Firestore', err);
        setSyncError('โหลดข้อมูลจากบัญชีไม่สำเร็จ ระบบจะใช้ข้อมูลในเครื่องนี้ไปก่อน');
      }
    });
    return () => {
      unsubBookings?.();
      unsubAuth();
    };
  }, []);

  const currentUid = user?.uid ?? 'demo_user';

  const handleSignIn = async () => {
    setAuthLoading(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      console.error('Sign in aborted or failed', err);
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    await signOutUser();
  };

  const handleCreateBooking = (draft: Omit<CareBooking, 'id' | 'ownerId'>) => {
    const newBooking: CareBooking = {
      ...draft,
      id: `bk_${Date.now().toString(36)}`,
      ownerId: currentUid,
    };
    setBookings((prev) => [newBooking, ...prev]);

    if (user) {
      createBookingInFirestore(newBooking, user.uid).catch((err) =>
        console.error('Sync booking failed', err),
      );
    }
  };

  const handleUpdateBooking = (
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
  ) => {
    setBookings((prev) =>
      prev.map((b) => (b.id === bookingId ? { ...b, ...patch } : b)),
    );

    if (user) {
      const { structuredDoctorNote: _omit, ...firestorePatch } = patch;
      if (Object.keys(firestorePatch).length > 0) {
        updateBookingInFirestore(bookingId, firestorePatch).catch((err) =>
          console.error('Sync booking update failed', err),
        );
      }
    }
  };

  const handleSaveSenior = (senior: SeniorProfile) => {
    setSeniors((prev) => {
      const exists = prev.some((s) => s.id === senior.id);
      return exists
        ? prev.map((s) => (s.id === senior.id ? senior : s))
        : [senior, ...prev];
    });
    if (user) {
      saveSeniorToFirestore(senior, user.uid).catch((err) =>
        console.error('Sync senior failed', err),
      );
    }
  };

  const handleToggleFavorite = (caregiverId: string) => {
    setFavoriteIds((prev) => {
      const next = prev.includes(caregiverId)
        ? prev.filter((id) => id !== caregiverId)
        : [...prev, caregiverId].slice(0, 20);
      if (user) {
        saveUserFavorites(user.uid, user.displayName || 'ผู้ใช้งาน', next).catch((err) =>
          console.error('Sync favorites failed', err),
        );
      }
      return next;
    });
  };

  const handleBookCaregiver = (caregiverId: string) => {
    setPreselectedCaregiverId(caregiverId);
    setActiveTab('home');
    window.setTimeout(() => {
      document.getElementById('booking-studio')?.scrollIntoView({ behavior: 'smooth' });
    }, 50);
  };

  const handleToggleJoinCarpool = (carpoolId: string) => {
    setCarpools((prev) =>
      prev.map((ride) => {
        if (ride.id !== carpoolId) return ride;
        const alreadyIn = ride.participantUids.includes(currentUid);
        if (alreadyIn) {
          const nextParticipants = ride.participantUids.filter((id) => id !== currentUid);
          return {
            ...ride,
            participantUids: nextParticipants,
            seatsTaken: Math.max(1, nextParticipants.length),
          };
        }
        if (ride.seatsTaken >= ride.maxSeats) return ride;
        const nextParticipants = [...ride.participantUids, currentUid];
        return {
          ...ride,
          participantUids: nextParticipants,
          seatsTaken: nextParticipants.length,
        };
      }),
    );
  };

  const handleCreateCarpool = (
    draft: Omit<CarpoolRide, 'id' | 'ownerId' | 'participantUids' | 'isOpen'>,
  ) => {
    const newRide: CarpoolRide = {
      ...draft,
      id: `cp_${Date.now().toString(36)}`,
      ownerId: currentUid,
      participantUids: [currentUid],
      isOpen: true,
    };
    setCarpools((prev) => [newRide, ...prev]);
  };

  const navItems: { id: TabId; label: string; icon: typeof Home }[] = [
    { id: 'home', label: 'หน้าหลัก', icon: Home },
    { id: 'journey', label: 'สถานะ', icon: Activity },
    { id: 'briefing', label: 'โปรไฟล์', icon: UserRound },
    { id: 'caregivers', label: 'ผู้ดูแล', icon: Heart },
    { id: 'carpool', label: 'ร่วมเดินทาง', icon: Car },
  ];

  return (
    <div className="min-h-screen bg-[#F7FAF8] text-[#0F291E] flex flex-col">
      {/* Top Bar: 3-Zone Contract on Desktop, Compact 52px Bar on Mobile */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-[#DCE8E0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-12 md:h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-element Brand Wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('home')}
            className="text-lg font-bold tracking-tight text-[#0F291E] whitespace-nowrap shrink-0 text-left"
          >
            พาแคร์ <span className="text-[#1B6B4A]">PhaCare</span>
          </button>

          {/* Zone 2: 5 Concise Single-Line Nav Links (Desktop) */}
          <nav
            aria-label="เมนูหลัก"
            className="hidden md:flex items-center gap-6 text-sm font-medium"
          >
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`py-2 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'border-[#1B6B4A] text-[#0F291E] font-semibold'
                      : 'border-transparent text-[#4A6357] hover:text-[#0F291E]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single Primary Action */}
          <div className="flex items-center shrink-0">
            {user ? (
              <button
                type="button"
                onClick={handleSignOut}
                className="inline-flex items-center gap-2 px-3.5 py-2 min-h-[40px] bg-[#EDF4EF] text-[#0F291E] text-xs font-semibold rounded-xl hover:bg-[#DCE8E0] transition-colors whitespace-nowrap shrink-0"
              >
                <span className="max-w-[110px] truncate">{user.displayName || 'บัญชีครอบครัว'}</span>
                <LogOut className="w-3.5 h-3.5 text-[#4A6357]" />
              </button>
            ) : (
              <button
                type="button"
                disabled={authLoading}
                onClick={handleSignIn}
                className="inline-flex items-center gap-2 px-4 py-2 min-h-[40px] bg-[#1B6B4A] text-white text-xs font-semibold rounded-xl hover:bg-[#15563B] transition-colors whitespace-nowrap shrink-0"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>{authLoading ? 'กำลังเชื่อมต่อ...' : 'เข้าสู่ระบบ'}</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <div role="note" className="bg-[#FFF7E0] border-b border-[#F3E2A9] text-[#5C4500] text-sm text-center px-4 py-2">
        โหมดสาธิต: ข้อมูลผู้ดูแล โรงพยาบาล และเวลารอเป็นข้อมูลตัวอย่าง ไม่ใช่การให้บริการจริง
      </div>
      {syncError && (
        <div role="alert" className="bg-[#FDECEC] border-b border-[#F5C2C2] text-[#7F1D1D] text-sm px-4 py-2 flex items-center justify-between gap-3">
          <span>{syncError}</span>
          <button type="button" onClick={() => setSyncError(null)} className="font-semibold underline shrink-0">ปิด</button>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 pb-24 md:pb-12">
        {activeTab === 'home' && (
          <BookingAndEstimatorView
            seniors={seniors}
            caregivers={CAREGIVERS}
            favoriteIds={favoriteIds}
            carpools={carpools}
            activeBooking={bookings[0]}
            preselectedCaregiverId={preselectedCaregiverId}
            onCreateBooking={handleCreateBooking}
            onNavigateTab={setActiveTab}
          />
        )}
        {activeTab === 'journey' && (
          <LiveJourneyView
            bookings={bookings}
            onUpdateBooking={handleUpdateBooking}
          />
        )}
        {activeTab === 'briefing' && (
          <SeniorBriefingView seniors={seniors} onSaveSenior={handleSaveSenior} />
        )}
        {activeTab === 'caregivers' && (
          <CaregiversDirectoryView
            caregivers={CAREGIVERS}
            favoriteIds={favoriteIds}
            onToggleFavorite={handleToggleFavorite}
            onBookCaregiver={handleBookCaregiver}
          />
        )}
        {activeTab === 'carpool' && (
          <CarpoolView
            carpools={carpools}
            currentUid={currentUid}
            onToggleJoinCarpool={handleToggleJoinCarpool}
            onCreateCarpool={handleCreateCarpool}
          />
        )}
      </main>

      {/* Clean Minimal Footer (Desktop) */}
      <footer className="hidden md:block border-t border-[#DCE8E0] bg-white py-5">
        <div className="max-w-7xl mx-auto px-6 flex items-center justify-between text-xs text-[#4A6357]">
          <span>พาแคร์ (PhaCare) · แพลตฟอร์มดูแลการพาผู้สูงอายุพบแพทย์ครบวงจร</span>
          <span>ข้อมูลผู้ดูแลและโรงพยาบาลเป็นข้อมูลตัวอย่างสำหรับสาธิต</span>
        </div>
      </footer>

      {/* Mobile Fixed Thumb-Zone Bottom Tab Bar (<= 15% aggregate sticky height) */}
      <nav
        aria-label="นำทางบนมือถือ"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#DCE8E0]"
      >
        <div className="grid grid-cols-5 h-16 items-center">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 px-1 transition-colors ${
                  isActive ? 'text-[#1B6B4A] font-semibold' : 'text-[#4A6357]'
                }`}
              >
                <Icon className={`w-5 h-5 ${isActive ? 'stroke-[2.25]' : 'stroke-[1.75]'}`} />
                <span className="text-xs leading-tight whitespace-nowrap truncate max-w-full">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
