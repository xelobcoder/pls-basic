import { useEffect, useState } from 'react';
import { customFetch, customPut } from '@/lib/api';

export const LAYOUT_OPTIONS = [
     { value: 'classical', label: 'Classical', font: 'raleway' },
     { value: 'slack', label: 'Slack', font: 'lato' },
     { value: 'portal', label: 'Portal', font: 'inter' },
] as const;

export type LayoutPreference = typeof LAYOUT_OPTIONS[number]['value'];
const changeEvent = 'primebasic-layout-change';

export const FONT_OPTIONS = [
     { value: 'ubuntu', label: 'Ubuntu', family: 'var(--gr-font-ubuntu), "Ubuntu", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif' },
     { value: 'raleway', label: 'Raleway', family: 'Raleway, "Segoe UI", sans-serif' },
     { value: 'open-sans', label: 'Open Sans', family: '"Open Sans", "Segoe UI", sans-serif' },
     { value: 'candara', label: 'Candara', family: 'Candara, Calibri, "Segoe UI", sans-serif' },
     { value: 'segoe-ui', label: 'Segoe UI', family: '"Segoe UI", Tahoma, sans-serif' },
     { value: 'lato', label: 'Lato', family: 'Lato, "Helvetica Neue", sans-serif' },
     { value: 'inter', label: 'Inter', family: 'Inter, "Segoe UI", sans-serif' },
     { value: 'roboto', label: 'Roboto', family: 'Roboto, "Segoe UI", sans-serif' },
     { value: 'nunito-sans', label: 'Nunito Sans', family: '"Nunito Sans", "Segoe UI", sans-serif' },
     { value: 'source-sans-3', label: 'Source Sans', family: '"Source Sans 3", "Segoe UI", sans-serif' },
     { value: 'poppins', label: 'Poppins', family: 'Poppins, "Segoe UI", sans-serif' },
     { value: 'ibm-plex-sans', label: 'IBM Plex Sans', family: '"IBM Plex Sans", "Segoe UI", sans-serif' },
     { value: 'noto-sans', label: 'Noto Sans', family: '"Noto Sans", "Segoe UI", sans-serif' },
     { value: 'work-sans', label: 'Work Sans', family: '"Work Sans", "Segoe UI", sans-serif' },
     { value: 'dm-sans', label: 'DM Sans', family: '"DM Sans", "Segoe UI", sans-serif' },
     { value: 'public-sans', label: 'Public Sans', family: '"Public Sans", "Segoe UI", sans-serif' },
     { value: 'fira-sans', label: 'Fira Sans', family: '"Fira Sans", "Segoe UI", sans-serif' },
     { value: 'lexend-deca', label: 'Lexend Deca', family: '"Lexend Deca", "Segoe UI", sans-serif' },
] as const;
export const PRIMARY_COLOR_OPTIONS = [
     { value: 'ghana-blue', label: 'GhanaRents Signal Blue (#0f52d6)' },
     { value: 'prime-green', label: 'Prime Laboratory Green (#2e7d32)' },
] as const;

export type PrimaryColorPreference = typeof PRIMARY_COLOR_OPTIONS[number]['value'];

export const REPORT_FONT_OPTIONS = [{ value: 'times-new-roman', label: 'Times New Roman', family: '"Times New Roman", Times, serif' }, ...FONT_OPTIONS];
export interface AppearanceSettings { layout: LayoutPreference; fontFamily: string; reportFontFamily: string; primaryColor?: PrimaryColorPreference }
export const DEFAULT_APPEARANCE: AppearanceSettings = { layout: 'portal', fontFamily: 'ubuntu', reportFontFamily: 'times-new-roman', primaryColor: 'ghana-blue' };
export function resolveFontFamily(value: string, report = false): string {
     return (report ? REPORT_FONT_OPTIONS : FONT_OPTIONS).find(font => font.value === value)?.family || (report ? REPORT_FONT_OPTIONS[0].family : FONT_OPTIONS[0].family);
}

export function normalizeLayout(value: string | null): LayoutPreference {
     if (value === 'classic') return 'classical';
     return LAYOUT_OPTIONS.find(option => option.value === value)?.value || 'portal';
}

export function useLayoutPreference(_employeeId?: number) {
     const [settings, setSettings] = useState<AppearanceSettings>(DEFAULT_APPEARANCE);
     const [isSaving, setIsSaving] = useState(false);
     const [error, setError] = useState('');
     useEffect(() => {
          let active = true;
          const hydrate = async () => {
               try {
                    const value = await customFetch<AppearanceSettings>({ path: '/appearance' });
                    const normalized: AppearanceSettings = {
                         ...DEFAULT_APPEARANCE,
                         ...value,
                         primaryColor: value.primaryColor === 'prime-green' ? 'prime-green' : 'ghana-blue',
                    };
                    if (active) {
                         setSettings(normalized);
                         setError('');
                         if (typeof window !== 'undefined') {
                              window.localStorage.setItem('primebasic-primary-color', normalized.primaryColor || 'ghana-blue');
                         }
                    }
               } catch (cause) {
                    if (active) setError(cause instanceof Error ? cause.message : 'Unable to load appearance settings');
               }
          };
          hydrate();
          window.addEventListener(changeEvent, hydrate);
          window.addEventListener('focus', hydrate);
          return () => {
               active = false;
               window.removeEventListener(changeEvent, hydrate);
               window.removeEventListener('focus', hydrate);
          };
     }, []);

     async function saveAppearance(value: AppearanceSettings) {
          setIsSaving(true);
          try {
               const payload: AppearanceSettings = {
                    ...value,
                    primaryColor: value.primaryColor === 'prime-green' ? 'prime-green' : 'ghana-blue',
               };
               const saved = await customPut<AppearanceSettings>({ path: '/appearance', body: payload });
               setSettings(saved);
               setError('');
               if (typeof window !== 'undefined') {
                    window.localStorage.setItem('primebasic-primary-color', saved.primaryColor || 'ghana-blue');
               }
               window.dispatchEvent(new Event(changeEvent));
          } catch (cause) {
               const message = cause instanceof Error ? cause.message : 'Unable to save appearance settings';
               setError(message);
               throw cause;
          } finally { setIsSaving(false); }
     }

     return { ...settings, settings, saveAppearance, isSaving, error };
}