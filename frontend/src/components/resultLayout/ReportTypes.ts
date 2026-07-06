export interface Facility {
    ID: number;
    CreatedAt: string;
    UpdatedAt: string;
    DeletedAt: null | string;
    FacilityName: string;
    Address: string;
    Phone: string;
    Email: string;
    Website: string;
    Image: string;
  }
  
  export interface Patient {
    id: number;
    patientId: string;
    firstname: string;
    lastname: string;
    middlename: string;
    dateOfBirth: string;
    age: number;
    ageType: string;
    gender: string;
    mobile: string;
    whatAppcontact: string;
    email: string;
    occupation: string;
    patientOrganization: string;
    maritalstatus: string;
    refered: string;
    contactBelongsTo: string;
  }
  
  export interface ResultItem {
    name: string;
    plan: string;
    value: string;
    options?: string;
    textReference?: string;
  }
  
  export interface TestResult {
    id: number;
    serviceId: number;
    testId: string;
    patientId: string;
    year: number;
    month: number;
    day: number;
    results: ResultItem[];
    status: string;
    resultEntryBy: number;
    validatedBy: number;
    validatedAt: string;
    createdAt: string;
    updatedAt: string;
  }
  
  export interface Service {
    id: number;
    patientId: string;
    billingId: string;
    testId: string;
    price: number;
    refererId: number;
    refererType: string;
    time: string;
    year: number;
    month: number;
    day: number;
    billedBy: string;
    refunded: boolean;
    refundAmount: number;
    createdAt: string;
    updatedAt: string;
    panelName: string;
  }
  
  export interface ReportData {
    facility: Facility;
    patient: Patient;
    result: TestResult;
    validationUser: {
      name:string,
      phone:string,
      role:string,
    },
    entryUser: {
      name:string,
      phone:string,
      role:string,
    },
    service: Service;
    category: {
      id: number;
      category:string,
      description:string,
    }
  }