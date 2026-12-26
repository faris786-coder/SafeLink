export type UserRole = "admin" | "clinic" | "courier" | "viewer";
export type AlertStatus = "AVAILABLE" | "DEPLETED";

export interface User {
  id: string;
  email: string;
  role: UserRole;
  is_active: boolean;
  created_at: string;
}

export interface Alert {
  id: string;
  location: string;
  resource: string;
  status: AlertStatus;
  description: string | null;
  lat: number | null;
  lng: number | null;
  created_by: string | null;
  origin_device_id: string;
  is_deleted: boolean;
  created_at: string;
  updated_at: string;
}

export interface Tokens {
  access_token: string;
  refresh_token: string;
  token_type: string;
}
