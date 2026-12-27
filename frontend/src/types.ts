export type UserRole = "admin" | "clinic" | "courier" | "viewer";
export type AlertStatus = "AVAILABLE" | "DEPLETED";

export const STOCK_ITEMS = ["O-", "O+", "A-", "A+", "B-", "B+", "AB-", "AB+", "OXYGEN", "BEDS", "CUSTOM"] as const;
export type StockItemType = (typeof STOCK_ITEMS)[number];
export type StockStatus = "HIGH" | "MEDIUM" | "LOW" | "DEPLETED";

export interface Node {
  id: string;
  name: string;
  lat: number;
  lng: number;
  contact_phone: string | null;
  public_key: string | null;
  created_at: string;
}

export interface StockItemRead {
  id: string;
  node_id: string;
  item: StockItemType;
  custom_label: string | null;
  status: StockStatus;
  note: string | null;
  reported_by: string | null;
  updated_at: string;
}

export interface AuditEntry {
  seq: number;
  id: string;
  node_id: string;
  item: string;
  status: string;
  actor_id: string | null;
  device_id: string | null;
  timestamp: string;
  prev_hash: string;
  hash: string;
}

export interface VerifyChainResponse {
  intact: boolean;
  record_count: number;
  broken_at_seq: number | null;
}

export interface MatchResult {
  node_id: string;
  node_name: string;
  item: StockItemType;
  custom_label: string | null;
  status: StockStatus;
  updated_at: string;
  is_stale: boolean;
  distance_km: number | null;
  contact_phone: string | null;
}

export interface User {
  id: string;
  email: string;
  role: UserRole;
  is_active: boolean;
  full_name: string | null;
  phone: string | null;
  organization: string | null;
  badge_id: string | null;
  emergency_contact: string | null;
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
