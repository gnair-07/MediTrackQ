export type StaffRole = 'CLINIC_ADMIN' | 'DOCTOR' | 'RECEPTIONIST';

export type TokenStatus =
  | 'BOOKED'
  | 'ARRIVED_WAITING'
  | 'CALLED_TO_CHAMBER'
  | 'IN_CONSULTATION'
  | 'COMPLETED'
  | 'BUMPED_DELAYED'
  | 'FORFEITED_NO_SHOW'
  | 'CANCELLED';

export interface DoctorOption {
  id: string;
  full_name: string;
  room_number: string | null;
  department: string;
}

export interface AppointmentTypeOption {
  id: string;
  name: string;
  baseline_duration_minutes: number;
}

export interface BookingOptionsResponse {
  clinic: {
    id: string;
    name: string;
    slug: string;
  };
  doctors: DoctorOption[];
  appointment_types: AppointmentTypeOption[];
}

export interface BookTokenRequest {
  doctor_id: string;
  appointment_type_id: string;
  patient_name: string;
  patient_phone: string;
}

export interface BookTokenResponse {
  token_id: string;
  token_display_number: number;
  display_code: string;
  current_status: TokenStatus;
  doctor_name: string;
  room_number: string | null;
  estimated_wait_mins: number;
  patients_ahead: number;
  patient_access_token: string;
  time_booked: string;
}

export interface TokenStatusResponse {
  token_id: string;
  session_id: string;
  clinic_name: string;
  clinic_slug: string;
  doctor_name: string;
  room_number: string | null;
  appointment_type: string;
  token_display_number: number;
  display_code: string;
  patient_full_name: string;
  current_status: TokenStatus;
  current_serving_token: number;
  patients_ahead: number;
  estimated_wait_mins: number;
  time_booked: string;
}

export interface StaffLoginResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
  user: {
    id: string;
    clinic_id: string;
    doctor_id: string | null;
    email: string;
    full_name: string;
    role: StaffRole;
  };
}
