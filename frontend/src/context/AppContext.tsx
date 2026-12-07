'use client';

import { createContext, useContext, useState, ReactNode, useEffect } from 'react';
import { validateSession, logoutUser } from '@/lib/auth-cookies';
import { customFetch } from '@/lib/api';
import { appMetadata } from './store';

export interface UserInformation {
  employeeid: number;
  username: string;
  role: string;
  email: string;
  loginTime: Date;
}

export interface AppMetadata {
  company: string;
  daysToExpiration: number;
}

interface AppContextType {
  user: UserInformation | null;
  company: string;
  setCompany: (company: string) => void;
  daysToExpiration: number;
  isAuthenticated: boolean;
  isHydrated: boolean;
  logout: () => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

const APP_META_STORAGE_KEY = 'primebasic-app-meta';

function deserializeMeta(rawMeta: string | null): AppMetadata {
  if (!rawMeta) {
    return { company: '', daysToExpiration: appMetadata.daysToExpiration };
  }

  try {
    return JSON.parse(rawMeta) as AppMetadata;
  } catch {
    return { company: '', daysToExpiration: appMetadata.daysToExpiration };
  }
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserInformation | null>(null);
  const [company, setCompanyState] = useState<string>('');
  const [daysToExpiration, setDaysToExpiration] = useState<number>(appMetadata.daysToExpiration);
  const [isHydrated, setIsHydrated] = useState(false);

  // Hydrate from cookies on mount (validate via Next.js API route)
  useEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }

    async function hydrate() {
      // Load app metadata from localStorage
      const storedMeta = deserializeMeta(window.localStorage.getItem(APP_META_STORAGE_KEY));
      setCompanyState(storedMeta.company || '');
      setDaysToExpiration(storedMeta.daysToExpiration ?? appMetadata.daysToExpiration);

      // Validate session via Next.js API route (checks HTTP-only cookie)
      try {
        const validation = await validateSession();
        if (validation.authenticated && validation.user) {
          setUser({
            employeeid: validation.user.employeeId,
            username: validation.user.username,
            role: validation.user.role,
            email: validation.user.email,
            loginTime: new Date(),
          });
          try {
            const facRes = await fetch('/api/backend/facilities', { cache: 'no-store' });
            if (facRes.ok) {
              const facJson = await facRes.json() as { data?: Array<{ FacilityName?: string }> };
              const facilityName = facJson?.data?.[0]?.FacilityName?.trim();
              if (facilityName) {
                setCompanyState(facilityName);
              }
            }
          } catch {
            // Keep existing company metadata fallback
          }
        }
      } catch (error) {
        console.warn('Session validation failed:', error);
        // User will be null if not authenticated
      }

      setIsHydrated(true);
    }

    hydrate();
  }, []);

  useEffect(() => {
    if (!isHydrated || !user) return;

    let active = true;
    customFetch<{ data?: Array<{ FacilityName?: string }> }>({ path: '/facilities' })
      .then(response => {
        const facilityName = response.data?.[0]?.FacilityName?.trim();
        if (active && facilityName) setCompanyState(facilityName);
      })
      .catch(error => {
        console.warn('Failed to load facility name for the application header:', error);
      });

    return () => {
      active = false;
    };
  }, [isHydrated, user]);

  // Persist app metadata
  useEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }

    window.localStorage.setItem(
      APP_META_STORAGE_KEY,
      JSON.stringify({ company, daysToExpiration }),
    );
  }, [company, daysToExpiration]);

  function setCompany(newCompany: string) {
    setCompanyState(newCompany);
  }

  function logout() {
    setUser(null);
    setCompanyState('');
    // Clear HTTP-only cookie via Next.js API route
    logoutUser().catch(error => console.error('Logout error:', error));
  }

  return (
    <AppContext.Provider
      value={{
        user,
        company,
        setCompany,
        daysToExpiration,
        isAuthenticated: !!user,
        isHydrated,
        logout,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const context = useContext(AppContext);
  if (context === undefined) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
}