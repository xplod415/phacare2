export type HospitalType = 'public' | 'private';

export type ServiceTierId = 'safe_dropoff' | 'hospital_buddy' | 'care_plus';

export type JourneyStatus =
  | 'scheduled'
  | 'en_route'
  | 'screening'
  | 'waiting_doctor'
  | 'in_room'
  | 'relay_handoff'
  | 'completed';

export interface HospitalInfo {
  id: string;
  name: string;
  type: HospitalType;
  district: string;
  avgWaitPublicPrivateMins: number;
  parkingWalkMins: number;
  departments: DepartmentWaitProfile[];
}

export interface DepartmentWaitProfile {
  name: string;
  avgQueueMins: number;
  avgConsultMins: number;
  complexityLevel: 'standard' | 'moderate' | 'high';
}

export interface ServiceTierSpec {
  id: ServiceTierId;
  titleTh: string;
  subtitleTh: string;
  shortDesc: string;
  basePriceTHB: number;
  includedHours: number;
  extraHourTHB: number;
  suitableFor: string[];
  includes: string[];
}

export interface CaregiverProfile {
  id: string;
  name: string;
  roleTitle: string;
  qualification: string;
  experienceYears: number;
  completedTrips: number;
  rating: number;
  zone: string;
  specialties: string[];
  criminalCheckVerified: boolean;
  elderlyTrainingCertified: boolean;
  supportedTiers: ServiceTierId[];
  avatarUrl: string;
  bio: string;
}

export interface SeniorProfile {
  id: string;
  ownerId: string;
  name: string;
  age: number;
  relationship: string;
  district: string;
  hearingNote: string;
  mobilityAid: string;
  chronicConditions: string[];
  medicationsSummary: string;
  dietaryAlerts: string;
  emergencyContact: string;
  avatarUrl?: string;
}

export interface DoctorNoteStructured {
  bloodResultSummary: string;
  medicationAdjustment: string;
  dietaryRestrictions: string;
  doctorAdvice: string;
  nextAppointmentDate: string;
  nextAppointmentTime: string;
}

export interface CareBooking {
  id: string;
  ownerId: string;
  seniorId: string;
  seniorName: string;
  hospitalId: string;
  hospitalName: string;
  hospitalType: HospitalType;
  department: string;
  serviceTier: ServiceTierId;
  caregiverId: string;
  caregiverName: string;
  appointmentDate: string;
  appointmentTime: string;
  estimatedWaitMins: number;
  estimatedTotalMins: number;
  estimatedPriceTHB: number;
  carpoolJoined: boolean;
  status: JourneyStatus;
  relayActive: boolean;
  relayCaregiverName: string;
  digitalCareNote: string;
  doctorNoteSummary: string;
  structuredDoctorNote?: DoctorNoteStructured;
  nextAppointmentDate: string;
}

export interface CarpoolRide {
  id: string;
  ownerId: string;
  district: string;
  pickupZone: string;
  hospitalName: string;
  rideDate: string;
  departureTime: string;
  baseFareTHB: number;
  maxSeats: number;
  seatsTaken: number;
  participantUids: string[];
  companionSummary: string;
  isOpen: boolean;
}

export interface TimeEstimateResult {
  estimatedWaitMins: number;
  estimatedTotalMins: number;
  peakAdjusted: boolean;
  recommendedTier: ServiceTierId;
  recommendationReason: string;
  relayShiftRecommended: boolean;
  shiftWindowLabel: string;
}

export interface PricingBreakdown {
  baseTHB: number;
  overtimeTHB: number;
  carpoolSavingsTHB: number;
  totalTHB: number;
}
