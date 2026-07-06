export enum OrganizationType {
  Hospital = "hospital",
  Laboratory = "laboratory",
  Clinic = "clinic",
  Pharmacy = "pharmacy",
  Insurance = "insurance"
}

export interface Organization {
  id?: number;
  name: string;
  code: string;
  type: OrganizationType;
  address?: string;
  phone?: string;
  email?: string;
  contactPerson?: string;
  status: 'active' | 'inactive';
  commission_rate?: number;
}