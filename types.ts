
export type SubmissionStatus = 'pending_review' | 'quote_sent' | 'confirmed' | 'declined' | 'completed';

export interface AIClassification {
  category: string;
  subtype: string;
  confidence: number;
  condition_hint: 'New' | 'Like-new' | 'Good (minor flaws)' | 'Fair (visible wear)' | 'Poor (damaged)' | 'Unknown';
  handling_flag: ('two-person' | 'fragile' | 'stairs likely' | 'disassembly')[];
}

export interface ClassifiedItem {
  image: string; // base64 string
  classification: AIClassification;
  userCategory?: string;
  isEdited?: boolean;
  manualPrice?: number;
}

export interface Availability {
  type: 'single' | 'range';
  startDate: string; // YYYY-MM-DD
  endDate?: string; // YYYY-MM-DD
  startTime: string; // HH:MM
  endTime: string; // HH:MM
}

export interface Submission {
  id: string;
  firstName: string;
  lastName: string;
  phone: string;
  address: string;
  availability: Availability[];
  notes: string;
  items: ClassifiedItem[];
  manualPrice?: number;
  status: SubmissionStatus;
  quotedPrice?: number;
  assignedPickupSlot?: Availability;
}

export type AppView = 'customer' | 'ops' | 'roadmap';

export interface CorrectionLogEntry {
  timestamp: string;
  image: string;
  originalClassification: AIClassification;
  correctedClassification: AIClassification;
}

// Types for the new Route Planning feature
export interface RouteStop {
  id: string;
  firstName: string;
  lastName: string;
  address: string;
  phone: string;
  itemCount: number;
  freeItemCount: number;
  chargeableItemCount: number;
  location: [number, number]; // [lat, lon] for map markers
  items: ClassifiedItem[]; // The actual items for this stop
  assignedPickupSlot?: Availability;
}

export interface OptimizedRoute {
  stops: RouteStop[];
  totalDurationMinutes: number;

  travelTimeMinutes: number;
  serviceTimeMinutes: number;
  totalDistanceMiles: number;
  totalRevenue: number;
  routeGeometry: any; // GeoJSON LineString for map rendering
}

export interface PriceBreakdown {
    itemFees: { description: string; price: number }[];
    surcharges: { description: string; price: number }[];
    total: number;
}