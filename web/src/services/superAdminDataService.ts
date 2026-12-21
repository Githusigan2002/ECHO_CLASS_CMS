import brandLogo from '../assets/echo-class-logo.png';

export interface SuperAdminUniversity {
  id: string;
  logo: string;
  name: string;
  code: string;
  country: string;
  city: string;
  address: string;
  website: string;
  email: string;
  phone: string;
  status: 'Active' | 'Pending' | 'Suspended' | 'Rejected';
  subscriptionPlan: 'Starter' | 'Professional' | 'Enterprise';
  registrationDate: string;
  totalStudents: number;
  totalLecturers: number;
  totalFaculties: number;
  maxStudentCapacity: number;
  storageUsedGB: number;
  maxStorageGB: number;
}

export interface UniversityAdmin {
  id: string;
  photo: string;
  name: string;
  email: string;
  phone: string;
  universityId: string;
  universityName: string;
  role: 'Primary Admin' | 'Secondary Admin' | 'System Operator';
  lastLogin: string;
  status: 'Active' | 'Inactive';
  createdAt: string;
}

export interface PlatformAnnouncement {
  id: string;
  title: string;
  content: string;
  audience: 'All Universities' | 'Selected Universities';
  targetUniversityIds?: string[];
  status: 'Published' | 'Scheduled' | 'Draft';
  publishDate: string;
  expiryDate?: string;
  createdByName: string;
  createdAt: string;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  user: string;
  userEmail: string;
  university: string;
  action: string;
  module: 'Universities' | 'Administrators' | 'Security' | 'Settings' | 'Billing' | 'Announcements';
  ipAddress: string;
  status: 'Success' | 'Warning' | 'Failed';
}

export interface SystemSettings {
  general: {
    platformName: string;
    logoUrl: string;
    supportEmail: string;
    contactNumber: string;
    timeZone: string;
  };
  security: {
    minPasswordLength: number;
    requireSpecialChar: boolean;
    sessionTimeoutMinutes: number;
    enableTwoFactor: boolean;
    maxLoginAttempts: number;
  };
  email: {
    smtpHost: string;
    smtpPort: number;
    smtpUsername: string;
    senderEmail: string;
    enableTLS: boolean;
  };
  storage: {
    maxFileUploadMB: number;
    allowedFileTypes: string;
    defaultStorageQuotaGB: number;
  };
  maintenance: {
    maintenanceMode: boolean;
    maintenanceMessage: string;
    lastBackupDate: string;
    backupStatus: string;
  };
}

export interface SuperAdminProfile {
  name: string;
  email: string;
  phone: string;
  role: string;
  avatar: string;
  title: string;
  department: string;
  location: string;
}


const initialUniversities: SuperAdminUniversity[] = [
  {
    id: 'univ-1',
    logo: 'ETU',
    name: 'EchoTech University',
    code: 'ETU',
    country: 'Sri Lanka',
    city: 'Colombo',
    address: '123 Knowledge Park Avenue',
    website: 'https://echotech.edu.lk',
    email: 'contact@echotech.edu.lk',
    phone: '+94 11 2345678',
    status: 'Active',
    subscriptionPlan: 'Professional',
    registrationDate: '2025-01-15',
    totalStudents: 2470,
    totalLecturers: 142,
    totalFaculties: 5,
    maxStudentCapacity: 5000,
    storageUsedGB: 184,
    maxStorageGB: 500,
  },
  {
    id: 'univ-2',
    logo: 'AIT',
    name: 'Apex Institute of Technology',
    code: 'AIT',
    country: 'Singapore',
    city: 'Singapore',
    address: '45 Innovation Boulevard',
    website: 'https://apextech.edu.sg',
    email: 'info@apextech.edu.sg',
    phone: '+65 6789 0123',
    status: 'Active',
    subscriptionPlan: 'Enterprise',
    registrationDate: '2024-11-20',
    totalStudents: 8400,
    totalLecturers: 420,
    totalFaculties: 8,
    maxStudentCapacity: 12000,
    storageUsedGB: 620,
    maxStorageGB: 2000,
  },
  {
    id: 'univ-3',
    logo: 'MSC',
    name: 'Metropolitan State College',
    code: 'MSC',
    country: 'United Kingdom',
    city: 'London',
    address: '788 Central Way',
    website: 'https://metstate.ac.uk',
    email: 'admin@metstate.ac.uk',
    phone: '+44 20 7946 0912',
    status: 'Pending',
    subscriptionPlan: 'Starter',
    registrationDate: '2026-08-01',
    totalStudents: 450,
    totalLecturers: 28,
    totalFaculties: 2,
    maxStudentCapacity: 1000,
    storageUsedGB: 35,
    maxStorageGB: 200,
  },
  {
    id: 'univ-4',
    logo: 'HIA',
    name: 'Horizon International Academy',
    code: 'HIA',
    country: 'Australia',
    city: 'Sydney',
    address: '12 Maritime Quay',
    website: 'https://horizon.edu.au',
    email: 'reg@horizon.edu.au',
    phone: '+61 2 9876 5432',
    status: 'Suspended',
    subscriptionPlan: 'Professional',
    registrationDate: '2025-06-10',
    totalStudents: 1250,
    totalLecturers: 84,
    totalFaculties: 4,
    maxStudentCapacity: 3000,
    storageUsedGB: 210,
    maxStorageGB: 500,
  },
  {
    id: 'univ-5',
    logo: 'SJC',
    name: 'St. Jude College of Health & Science',
    code: 'SJC',
    country: 'Canada',
    city: 'Toronto',
    address: '900 Medical Park Way',
    website: 'https://stjude.edu.ca',
    email: 'office@stjude.edu.ca',
    phone: '+1 416 555 0199',
    status: 'Active',
    subscriptionPlan: 'Enterprise',
    registrationDate: '2024-03-12',
    totalStudents: 6100,
    totalLecturers: 310,
    totalFaculties: 6,
    maxStudentCapacity: 10000,
    storageUsedGB: 480,
    maxStorageGB: 2000,
  },
  {
    id: 'univ-6',
    logo: 'KUT',
    name: 'Kyoto University of Technology',
    code: 'KUT',
    country: 'Japan',
    city: 'Kyoto',
    address: '15 Science Park Road',
    website: 'https://kyoto-tech.ac.jp',
    email: 'contact@kyoto-tech.ac.jp',
    phone: '+81 75 123 4567',
    status: 'Pending',
    subscriptionPlan: 'Professional',
    registrationDate: '2026-08-02',
    totalStudents: 3200,
    totalLecturers: 190,
    totalFaculties: 4,
    maxStudentCapacity: 5000,
    storageUsedGB: 190,
    maxStorageGB: 500,
  },
];

const initialAdmins: UniversityAdmin[] = [
  {
    id: 'adm-1',
    photo: 'JW',
    name: 'Prof. James Wilson',
    email: 'admin@echotech.edu.lk',
    phone: '+94 11 2345678',
    universityId: 'univ-1',
    universityName: 'EchoTech University',
    role: 'Primary Admin',
    lastLogin: '2026-08-03 18:42',
    status: 'Active',
    createdAt: '2025-01-15',
  },
  {
    id: 'adm-2',
    photo: 'SC',
    name: 'Dr. Sarah Chen',
    email: 's.chen@apextech.edu.sg',
    phone: '+65 6789 0123',
    universityId: 'univ-2',
    universityName: 'Apex Institute of Technology',
    role: 'Primary Admin',
    lastLogin: '2026-08-03 19:10',
    status: 'Active',
    createdAt: '2024-11-20',
  },
  {
    id: 'adm-3',
    photo: 'ET',
    name: 'Edward Thorne',
    email: 'e.thorne@metstate.ac.uk',
    phone: '+44 20 7946 0912',
    universityId: 'univ-3',
    universityName: 'Metropolitan State College',
    role: 'Primary Admin',
    lastLogin: '2026-08-01 10:15',
    status: 'Active',
    createdAt: '2026-08-01',
  },
  {
    id: 'adm-4',
    photo: 'MV',
    name: 'Marcus Vance',
    email: 'm.vance@horizon.edu.au',
    phone: '+61 2 9876 5432',
    universityId: 'univ-4',
    universityName: 'Horizon International Academy',
    role: 'Primary Admin',
    lastLogin: '2026-07-28 14:05',
    status: 'Inactive',
    createdAt: '2025-06-10',
  },
  {
    id: 'adm-5',
    photo: 'LT',
    name: 'Dr. Elizabeth Taylor',
    email: 'e.taylor@stjude.edu.ca',
    phone: '+1 416 555 0199',
    universityId: 'univ-5',
    universityName: 'St. Jude College of Health & Science',
    role: 'Primary Admin',
    lastLogin: '2026-08-03 15:20',
    status: 'Active',
    createdAt: '2024-03-12',
  },
];

const initialAnnouncements: PlatformAnnouncement[] = [
  {
    id: 'ann-1',
    title: 'Platform Maintenance Notice: v4.2 System Upgrade',
    content: 'The platform will undergo scheduled maintenance on Sunday at 02:00 UTC. System uptime will be restored within 30 minutes.',
    audience: 'All Universities',
    status: 'Published',
    publishDate: '2026-08-01',
    expiryDate: '2026-08-10',
    createdByName: 'SuperAdmin Team',
    createdAt: '2026-08-01 10:00',
  },
  {
    id: 'ann-2',
    title: 'New AI Attendance Analytics Engine Released',
    content: 'We have deployed the new AI Attendance Engine with 99.4% recognition precision across all Enterprise subscription tiers.',
    audience: 'All Universities',
    status: 'Published',
    publishDate: '2026-07-25',
    createdByName: 'Product Leadership',
    createdAt: '2026-07-25 09:30',
  },
  {
    id: 'ann-3',
    title: 'Storage Capacity Upgrade Available',
    content: 'Enterprise tenants can now expand cloud storage quota up to 5 TB per tenant cluster directly from the settings panel.',
    audience: 'Selected Universities',
    targetUniversityIds: ['univ-2', 'univ-5'],
    status: 'Scheduled',
    publishDate: '2026-08-10',
    createdByName: 'Infrastructure Engineering',
    createdAt: '2026-08-02 16:20',
  },
];

const initialAuditLogs: AuditLogEntry[] = [
  { id: 'log-101', timestamp: '2026-08-03 19:15:22', user: 'SuperAdmin (Alex Mercer)', userEmail: 'superadmin@echoclass.com', university: 'Platform Global', action: 'Approved University Registration (Kyoto Tech)', module: 'Universities', ipAddress: '192.168.1.45', status: 'Success' },
  { id: 'log-102', timestamp: '2026-08-03 18:42:10', user: 'Prof. James Wilson', userEmail: 'admin@echotech.edu.lk', university: 'EchoTech University', action: 'Logged into University Admin Portal', module: 'Security', ipAddress: '175.157.88.12', status: 'Success' },
  { id: 'log-103', timestamp: '2026-08-03 15:20:04', user: 'Dr. Elizabeth Taylor', userEmail: 'e.taylor@stjude.edu.ca', university: 'St. Jude College', action: 'Updated Subscription Auto-Renewal', module: 'Billing', ipAddress: '142.204.10.88', status: 'Success' },
  { id: 'log-104', timestamp: '2026-08-02 18:45:00', user: 'System Billing Monitor', userEmail: 'system@echoclass.com', university: 'Horizon International', action: 'Tenant Suspended due to Overdue Invoice', module: 'Universities', ipAddress: '10.0.0.1', status: 'Warning' },
  { id: 'log-105', timestamp: '2026-08-01 14:10:55', user: 'Edward Thorne', userEmail: 'e.thorne@metstate.ac.uk', university: 'Metropolitan State College', action: 'Submitted Registration Documents', module: 'Universities', ipAddress: '82.132.234.19', status: 'Success' },
  { id: 'log-106', timestamp: '2026-07-30 09:12:30', user: 'Unknown Attempt', userEmail: 'hacker@unauth.com', university: 'Apex Institute', action: 'Failed Login Attempt (Invalid Password)', module: 'Security', ipAddress: '203.0.113.195', status: 'Failed' },
];

const initialSettings: SystemSettings = {
  general: {
    platformName: 'Echo Class SaaS Enterprise Platform',
    logoUrl: brandLogo,
    supportEmail: 'support@echoclass.com',
    contactNumber: '+1 (800) 555-ECHO',
    timeZone: 'UTC+05:30 (Asia/Colombo)',
  },
  security: {
    minPasswordLength: 10,
    requireSpecialChar: true,
    sessionTimeoutMinutes: 30,
    enableTwoFactor: true,
    maxLoginAttempts: 5,
  },
  email: {
    smtpHost: 'smtp.sendgrid.net',
    smtpPort: 587,
    smtpUsername: 'apikey_echoclass_prod',
    senderEmail: 'noreply@echoclass.com',
    enableTLS: true,
  },
  storage: {
    maxFileUploadMB: 50,
    allowedFileTypes: '.pdf,.doc,.docx,.png,.jpg,.zip,.csv',
    defaultStorageQuotaGB: 500,
  },
  maintenance: {
    maintenanceMode: false,
    maintenanceMessage: 'System is under scheduled maintenance. We will be back online shortly.',
    lastBackupDate: '2026-08-03 03:00 UTC',
    backupStatus: 'Automated Snapshot Successful (2.4 TB)',
  },
};

const initialProfile: SuperAdminProfile = {
  name: 'Alex Mercer',
  email: 'alex.mercer@echoclass.com',
  phone: '+1 (415) 890-1234',
  role: 'Platform Director & Chief Systems Architect',
  avatar: 'AM',
  title: 'Senior Super Administrator',
  department: 'Global Platform Operations',
  location: 'San Francisco, CA (HQ)',
};


const getStored = <T>(key: string, fallback: T): T => {
  try {
    if (typeof window === 'undefined') return fallback;
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
};

const setStored = <T>(key: string, data: T): void => {
  try {
    if (typeof window !== 'undefined') localStorage.setItem(key, JSON.stringify(data));
  } catch (err) {
    console.warn(`Failed to save ${key} to localStorage:`, err);
  }
};


export const superAdminDataService = {
  // Universities
  getUniversities: (): SuperAdminUniversity[] => getStored('saas_universities', initialUniversities),
  saveUniversities: (data: SuperAdminUniversity[]) => setStored('saas_universities', data),
  getUniversityById: (id: string): SuperAdminUniversity | undefined => {
    const list = getStored('saas_universities', initialUniversities);
    return list.find(u => u.id === id);
  },
  addUniversity: (univ: Omit<SuperAdminUniversity, 'id' | 'registrationDate'>): SuperAdminUniversity => {
    const list = getStored('saas_universities', initialUniversities);
    const newRecord: SuperAdminUniversity = {
      ...univ,
      id: `univ-${Date.now()}`,
      registrationDate: new Date().toISOString().split('T')[0],
    };
    const updated = [newRecord, ...list];
    setStored('saas_universities', updated);
    return newRecord;
  },
  updateUniversity: (id: string, updates: Partial<SuperAdminUniversity>): SuperAdminUniversity | undefined => {
    const list = getStored('saas_universities', initialUniversities);
    const index = list.findIndex(u => u.id === id);
    if (index >= 0) {
      list[index] = { ...list[index], ...updates };
      setStored('saas_universities', list);
      return list[index];
    }
    return undefined;
  },
  deleteUniversity: (id: string): void => {
    const list = getStored('saas_universities', initialUniversities);
    const updated = list.filter(u => u.id !== id);
    setStored('saas_universities', updated);
  },

  // University Admins
  getAdmins: (): UniversityAdmin[] => getStored('saas_university_admins', initialAdmins),
  saveAdmins: (data: UniversityAdmin[]) => setStored('saas_university_admins', data),
  addAdmin: (admin: Omit<UniversityAdmin, 'id' | 'createdAt' | 'lastLogin'>): UniversityAdmin => {
    const list = getStored('saas_university_admins', initialAdmins);
    const newAdmin: UniversityAdmin = {
      ...admin,
      id: `adm-${Date.now()}`,
      createdAt: new Date().toISOString().split('T')[0],
      lastLogin: 'Never',
    };
    const updated = [newAdmin, ...list];
    setStored('saas_university_admins', updated);
    return newAdmin;
  },
  updateAdmin: (id: string, updates: Partial<UniversityAdmin>): UniversityAdmin | undefined => {
    const list = getStored('saas_university_admins', initialAdmins);
    const index = list.findIndex(a => a.id === id);
    if (index >= 0) {
      list[index] = { ...list[index], ...updates };
      setStored('saas_university_admins', list);
      return list[index];
    }
    return undefined;
  },
  deleteAdmin: (id: string): void => {
    const list = getStored('saas_university_admins', initialAdmins);
    setStored('saas_university_admins', list.filter(a => a.id !== id));
  },

  // Announcements
  getAnnouncements: (): PlatformAnnouncement[] => getStored('saas_announcements', initialAnnouncements),
  saveAnnouncements: (data: PlatformAnnouncement[]) => setStored('saas_announcements', data),

  // Audit Logs
  getAuditLogs: (): AuditLogEntry[] => getStored('saas_audit_logs', initialAuditLogs),
  saveAuditLogs: (data: AuditLogEntry[]) => setStored('saas_audit_logs', data),
  addAuditLog: (log: Omit<AuditLogEntry, 'id' | 'timestamp'>) => {
    const list = getStored('saas_audit_logs', initialAuditLogs);
    const entry: AuditLogEntry = {
      ...log,
      id: `log-${Date.now()}`,
      timestamp: new Date().toISOString().replace('T', ' ').substring(0, 19),
    };
    setStored('saas_audit_logs', [entry, ...list]);
  },

  // Settings
  getSettings: (): SystemSettings => getStored('saas_settings', initialSettings),
  saveSettings: (data: SystemSettings) => setStored('saas_settings', data),

  // Profile
  getProfile: (): SuperAdminProfile => getStored('saas_profile', initialProfile),
  saveProfile: (data: SuperAdminProfile) => setStored('saas_profile', data),
};
