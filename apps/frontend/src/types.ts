export type UserRole = 'customer' | 'pharmacist';

export interface User {
  user_id: string;
  name: string;
  email: string;
  role: UserRole;
  created_at?: string;
}

export interface AuthResponse {
  token: string;
  user: User;
}

export interface Medicine {
  medicine_id: string;
  name: string;
  generic_name: string;
  description: string;
  price: number;
  stock_qty: number;
  requires_rx: boolean;
  is_ethical: boolean;
  source_brand?: string;
  created_at?: string;
}

export interface MedicinesListResponse {
  data: Medicine[];
  total: number;
  page: number;
  limit: number;
}

export type ValidationStatus = 'PENDING' | 'VALID' | 'INCOMPLETE' | 'INVALID' | 'MANUAL_REVIEW';

export interface EthicalAlternative {
  prescribed_name: string;
  medicine_type: string;
  ethical_name: string;
  generic_salt: string;
  dosage: string;
  quantity: number;
  estimated_branded_price: number;
  ethical_price: number;
  requires_rx: boolean;
  description: string;
  catalogue_medicine_id: string;
  added_to_catalogue: boolean;
}

export interface Prescription {
  prescription_id: string;
  user_id: string;
  file_path: string;
  extracted_text: string;
  prescription_type: string;
  patient_name?: string;
  doctor_name?: string;
  date?: string;
  validation_status: ValidationStatus;
  validation_notes?: string[];
  ethical_alternatives: EthicalAlternative[];
  created_at: string;
}

export type OrderStatus = 'IN_REVIEW' | 'APPROVED' | 'REJECTED';

export interface OrderItem {
  medicine_id: string;
  medicine_name: string;
  generic_name: string;
  is_ethical: boolean;
  requires_rx: boolean;
  quantity: number;
  unit_price: number;
}

export interface Order {
  order_id: string;
  user_id: string;
  student_name: string;
  student_email: string;
  prescription_id?: string;
  items: OrderItem[];
  total: number;
  status: OrderStatus;
  reviewed_by?: string;
  review_note?: string;
  created_at: string;
  updated_at: string;
}

export interface CartItem {
  medicine: Medicine;
  quantity: number;
}

export type ReviewQueueStatus = 'PENDING_REVIEW' | 'APPROVED' | 'REJECTED';

export interface ProposedMedicineForReview {
  rawMedicineInput: string;
  suggestedSaltOrComposition: string;
  strength: string;
  quantity: number;
  userNotes: string;
}

export interface ReviewQueueItem {
  item_id: string;
  user_id: string;
  student_name: string;
  student_email: string;
  raw_medicine_input: string;
  suggested_salt_or_composition: string;
  strength: string;
  quantity: number;
  user_notes: string;
  status: ReviewQueueStatus;
  fsharp_validation_status: ValidationStatus;
  fsharp_notes?: string[];
  reviewed_by?: string;
  review_note?: string;
  created_at: string;
}

export interface AssistantChatMessage {
  role: 'user' | 'assistant';
  text: string;
  proposedMedicine?: ProposedMedicineForReview;
  queued?: boolean;
}
