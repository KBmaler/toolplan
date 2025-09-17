// FIX: Changed import statement to fix module resolution issue for Session type.
import { Session } from '@supabase/supabase-js';

export interface EmployeeGroup {
  id: string;
  name: string;
  order: number;
}

export interface SiteCategory {
  id: string;
  name: string;
  order: number;
}

export interface PushSubscriptionJSON {
  endpoint: string;
  expirationTime?: number | null;
  keys: {
    p256dh: string;
    auth: string;
  };
}

// Defines the set of possible permissions in the application
export type Permission =
  | 'employees:read'
  | 'employees:write'
  | 'employees:manage-roles'
  | 'projects:read'
  | 'projects:write'
  | 'customers:read'
  | 'resources:read'
  | 'absences:read'
  | 'absences:write'
  | 'reports:view'
  | 'finances:view'
  | 'management:view-all'
  | 'assistant:use';

// Represents a user role with a specific set of permissions
export interface Role {
  id: string;
  name: string;
  permissions: Permission[];
}

export interface DashboardNote {
  id: string;
  text: string;
  completed: boolean;
}

export interface Employee {
  id: string; // Will now be the Supabase Auth User ID
  firstName: string;
  lastName: string;
  photoUrl?: string;
  email?: string;
  phone?: string;
  address?: string;
  birthday?: string; // YYYY-MM-DD
  groupId?: string;
  order: number;
  qualifications?: string[];
  hourlyRate?: number;
  roleId: string;
  pushSubscriptions?: PushSubscriptionJSON[];
  dashboardNotes?: DashboardNote[];
  vehicleId?: string;
  apprenticeshipStartDate?: string; // YYYY-MM-DD
  hireDate?: string; // YYYY-MM-DD
  schoolDay?: number; // 0=Sunday, 1=Monday... 6=Saturday
}

export interface Photo {
  id: string;
  url: string; // can be a base64 data URL or a public Supabase URL
  description?: string;
}

export interface AppointmentParticipant {
  employeeId: string;
  status: 'pending' | 'accepted' | 'declined';
}

export interface ProjectAppointment {
  id: string;
  siteId: string;
  title: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime?: string; // HH:mm
  notes?: string;
  participants?: AppointmentParticipant[]; // Employee IDs + RSVP status
}

export interface MaterialEntry {
  id: string;
  description: string;
  cost: number;
}

export interface PaintTone {
    id: string;
    area: string;
    tone: string;
}

export interface Nachtrag {
  id: string;
  description: string;
  amount: number;
}

export interface LVItem {
    id: string;
    oz: string; // Ordnungszahl, e.g., 01.01.0010
    level: number; // to represent hierarchy
    isTitle: boolean; // to distinguish titles from positions
    shortText: string;
    longText?: string;
    quantity?: number;
    unit?: string;
    unitPrice?: number;
    totalPrice?: number;
}

export interface PlanMarker {
    id: string;
    x: number; // percentage
    y: number; // percentage
    type: 'defect' | 'extra_work' | 'info';
    text: string;
    status: 'open' | 'in_progress' | 'done';
    photos?: Photo[]; 
    authorId: string;
    authorName: string;
    createdAt: string; // ISO string
}

export interface Plan {
    id: string;
    name: string;
    url: string; // URL to the PDF/image in Supabase Storage
    markers: PlanMarker[];
}


export interface Site {
  id: string;
  name: string;
  address: string;
  zipCode: string;
  latitude?: number;
  longitude?: number;
  color: string;
  categoryId?: string;
  order: number;
  customerContactName: string;
  customerContactPhone?: string;
  customerContactEmail?: string;
  customerContactAddress?: string;
  customerContactZipCode?: string;
  customerNotes?: string;
  projectNumber?: string;
  costCenter?: string;
  projectManagerId?: string; // ID of the responsible employee
  photos?: Photo[];
  budgetHours?: number;
  budgetMaterialCost?: number;
  actualMaterialEntries?: MaterialEntry[];
  acceptanceProtocols?: AcceptanceProtocol[];
  appointments?: ProjectAppointment[];
  customerPortal?: {
    enabled: boolean;
    shareToken: string;
  };
  paintTones?: PaintTone[];
  safeCode?: string;

  // New fields for detailed project management
  angebotssumme?: number;
  nachtraege?: Nachtrag[];
  bauherr?: string;
  bauleiter?: string;
  architekt?: string;
  
  // New features: GAEB and Interactive Plans
  leistungsverzeichnis?: LVItem[];
  plans?: Plan[];
}

export interface AcceptanceProtocol {
    id: string;
    siteId: string;
    date: string; // YYYY-MM-DD
    notes?: string;
    customerName?: string;
    customerSignatureUrl?: string; // a data URL of the signature
    employeeSignatureUrl?: string; // a data URL of the signature
}


export interface SpecialEventTypeDefinition {
  id:string;
  name: string;
  color: string;
  icon: string; // Key for an icon map, e.g., 'vacation', 'school'
}

export interface RecurrenceRule {
  frequency: 'weekly';
  daysOfWeek: number[]; // 0=Sunday, 1=Monday, ..., 6=Saturday
  until?: string; // YYYY-MM-DD
}

export interface Task {
    id: string;
    text: string;
    completed: boolean;
    priority?: 'high' | 'medium' | 'low';
    assigneeId?: string;
}

export interface Vehicle {
    id: string;
    name: string;
    licensePlate: string;
}

export interface Tool {
    id: string;
    name: string;
}

export type GermanState = 'NATIONAL' | 'BW' | 'BY' | 'BE' | 'BB' | 'HB' | 'HH' | 'HE' | 'MV' | 'NI' | 'NW' | 'RP' | 'SL' | 'SN' | 'ST' | 'SH' | 'TH';


export interface CompanyData {
    name: string;
    address: string;
    zipCode?: string;
    city?: string;
    phone?: string;
    email?: string;
    website?: string;
    federalState?: GermanState;
    emailAutomation?: {
        enabled: boolean;
        dayOfWeek: number; // 0=Sunday, 1=Monday ... 6=Saturday
        hour: number;      // 0-23 (UTC)
        minute?: number;
    };
}

export interface TimeEntry {
    id: string;
    startTime: string; // ISO 8601 string
    endTime?: string; // ISO 8601 string
}

export interface Material {
    id: string;
    name: string;
    unit: string; // e.g., 'Liter', 'Stück', 'm²'
    price?: number;
}

export interface MaterialNeeded {
    materialId: string;
    quantity: number;
}

export interface Comment {
    id: string;
    authorName: string;
    timestamp: string; // ISO 8601 string
    text: string;
}

export interface ChecklistTemplate {
    id: string;
    name: string;
    items: string[];
}

export interface VacationRequest {
  id: string;
  employeeId: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  note?: string;
  status: 'pending' | 'approved' | 'rejected';
  rejectionReason?: string;
}

export interface Assignment {
  id: string;
  employeeId: string;
  startDate: string; // Format: YYYY-MM-DD
  endDate: string;   // Format: YYYY-MM-DD
  type: string; // 'assignment' or a special event ID
  siteId?: string; // Only for type 'assignment'
  startTime?: string; // Format: HH:mm
  endTime?: string;   // Format: HH:mm
  note?: string;
  recurrence?: RecurrenceRule;
  exceptionDates?: string[]; // YYYY-MM-DD strings
  vehicleId?: string;
  toolIds?: string[];
  tasks?: Task[];
  timeEntries?: TimeEntry[];
  materialsNeeded?: MaterialNeeded[];
  comments?: Comment[];
}

export interface ActivityLog {
  id: string;
  timestamp: string; // ISO 8601 string
  authorId: string;
  authorName: string;
  details: string;
}

export interface ChatMessage {
  id: string;
  timestamp: string; // ISO 8601 string
  authorId: string;
  authorName: string;
  authorPhotoUrl?: string;
  text: string;
  recipientId?: string; // Employee ID for private messages
}

export type SyncStatus = 'saving' | 'saved' | 'error';

export interface ActiveFilters {
    sites: string[];
    qualifications: string[];
}

// The full application state stored in the database
export interface AppState {
    employees: Employee[];
    sites: Site[];
    assignments: Assignment[];
    employeeGroups: EmployeeGroup[];
    siteCategories: SiteCategory[];
    specialEventTypes: SpecialEventTypeDefinition[];
    vehicles: Vehicle[];
    materials: Material[];
    checklistTemplates: ChecklistTemplate[];
    tools: Tool[];
    companyData: CompanyData;
    vacationRequests: VacationRequest[];
    roles: Role[];
    activityLog: ActivityLog[];
    chatMessages: ChatMessage[];
}

export type NewEmployeeData = Omit<Employee, 'id' | 'order' | 'pushSubscriptions' | 'dashboardNotes'> & { password: string };
export type SessionState = { session: Session | null };
// FIX: Add missing AuthResult type definition
export type AuthResult = {
  success: boolean;
  error?: string;
};