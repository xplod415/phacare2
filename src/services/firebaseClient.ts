import { initializeApp } from 'firebase/app';
import { initializeAppCheck, ReCaptchaV3Provider } from 'firebase/app-check';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type { CareBooking, CarpoolRide, SeniorProfile } from '../types/phacare';

const app = initializeApp(firebaseConfig);
if (firebaseConfig.recaptchaSiteKey) {
  initializeAppCheck(app, {
    provider: new ReCaptchaV3Provider(firebaseConfig.recaptchaSiteKey),
    isTokenAutoRefreshEnabled: true,
  });
}
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testFirestoreConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

export async function signInWithGoogle() {
  const provider = new GoogleAuthProvider();
  return signInWithPopup(auth, provider);
}

export async function signOutUser() {
  return signOut(auth);
}

export async function fetchUserFavorites(uid: string): Promise<string[] | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    const data = snap.data();
    return Array.isArray(data.favoriteCaregiverIds) ? data.favoriteCaregiverIds : [];
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveUserFavorites(
  uid: string,
  displayName: string,
  favoriteCaregiverIds: string[],
): Promise<void> {
  const path = `users/${uid}`;
  const boundedFavorites = favoriteCaregiverIds.slice(0, 20);
  try {
    const ref = doc(db, 'users', uid);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid,
        displayName: (displayName || 'ผู้ใช้งานพาแคร์').slice(0, 80),
        favoriteCaregiverIds: boundedFavorites,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        displayName: (displayName || 'ผู้ใช้งานพาแคร์').slice(0, 80),
        favoriteCaregiverIds: boundedFavorites,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchUserSeniors(uid: string): Promise<SeniorProfile[]> {
  const path = 'seniors';
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(25));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ ...(d.data() as Omit<SeniorProfile, 'id'>), id: d.id }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveSeniorToFirestore(senior: SeniorProfile, uid: string): Promise<void> {
  const safeId = senior.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `seniors/${safeId}`;
  try {
    const ref = doc(db, 'seniors', safeId);
    const existingSnap = await getDoc(ref);
    const payload = {
      ownerId: uid,
      name: senior.name.slice(0, 80),
      age: Math.min(120, Math.max(40, Math.round(senior.age))),
      relationship: senior.relationship.slice(0, 40),
      district: senior.district.slice(0, 60),
      hearingNote: senior.hearingNote.slice(0, 160),
      mobilityAid: senior.mobilityAid.slice(0, 80),
      chronicConditions: senior.chronicConditions.slice(0, 10).map((c) => c.slice(0, 100)),
      medicationsSummary: senior.medicationsSummary.slice(0, 240),
      dietaryAlerts: senior.dietaryAlerts.slice(0, 160),
      emergencyContact: senior.emergencyContact.slice(0, 80),
      updatedAt: serverTimestamp(),
    };
    if (!existingSnap.exists()) {
      await setDoc(ref, { ...payload, createdAt: serverTimestamp() });
    } else {
      await updateDoc(ref, payload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchUserBookings(uid: string): Promise<CareBooking[]> {
  const path = 'bookings';
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(30));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ ...(d.data() as Omit<CareBooking, 'id'>), id: d.id }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createBookingInFirestore(booking: CareBooking, uid: string): Promise<void> {
  const safeId = booking.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `bookings/${safeId}`;
  try {
    await setDoc(doc(db, 'bookings', safeId), {
      ownerId: uid,
      seniorId: booking.seniorId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128),
      seniorName: booking.seniorName.slice(0, 80),
      hospitalId: booking.hospitalId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64),
      hospitalName: booking.hospitalName.slice(0, 100),
      hospitalType: booking.hospitalType,
      department: booking.department.slice(0, 80),
      serviceTier: booking.serviceTier,
      caregiverId: booking.caregiverId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64),
      caregiverName: booking.caregiverName.slice(0, 80),
      appointmentDate: booking.appointmentDate.slice(0, 20),
      appointmentTime: booking.appointmentTime.slice(0, 10),
      estimatedWaitMins: Math.round(booking.estimatedWaitMins),
      estimatedTotalMins: Math.round(booking.estimatedTotalMins),
      estimatedPriceTHB: Math.round(booking.estimatedPriceTHB),
      carpoolJoined: Boolean(booking.carpoolJoined),
      status: booking.status,
      relayActive: Boolean(booking.relayActive),
      relayCaregiverName: booking.relayCaregiverName.slice(0, 80),
      digitalCareNote: booking.digitalCareNote.slice(0, 400),
      doctorNoteSummary: booking.doctorNoteSummary.slice(0, 600),
      nextAppointmentDate: booking.nextAppointmentDate.slice(0, 20),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateBookingInFirestore(
  bookingId: string,
  fields: Partial<
    Pick<
      CareBooking,
      | 'status'
      | 'relayActive'
      | 'relayCaregiverName'
      | 'digitalCareNote'
      | 'doctorNoteSummary'
      | 'nextAppointmentDate'
    >
  >,
): Promise<void> {
  const safeId = bookingId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `bookings/${safeId}`;
  try {
    await updateDoc(doc(db, 'bookings', safeId), {
      ...fields,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchOpenCarpools(): Promise<CarpoolRide[]> {
  const path = 'carpools';
  try {
    const q = query(collection(db, path), where('isOpen', '==', true), limit(25));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      ...(d.data() as Omit<CarpoolRide, 'id' | 'pickupZone' | 'companionSummary'>),
      id: d.id,
      pickupZone: 'โซนชุมชนใกล้เคียง',
      companionSummary: 'ผู้สูงอายุร่วมเดินทางในเส้นทางเดียวกัน',
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

/** Live updates of the signed-in user's bookings (family sees status changes instantly). */
export function subscribeUserBookings(
  uid: string,
  onData: (bookings: CareBooking[]) => void,
  onError: (err: unknown) => void,
): () => void {
  const q = query(collection(db, 'bookings'), where('ownerId', '==', uid), limit(30));
  return onSnapshot(
    q,
    (snap) =>
      onData(
        snap.docs.map((d) => {
          const { createdAt: _c, updatedAt: _u, ...data } = d.data() as Record<string, unknown>;
          return { ...(data as Omit<CareBooking, 'id'>), id: d.id };
        }),
      ),
    onError,
  );
}
