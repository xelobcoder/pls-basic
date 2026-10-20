export function dailyRequestUrl(billingId: string, date?: string): string {
     const params = new URLSearchParams({ billingId });
     if (date && /^\d{4}-\d{2}-\d{2}$/.test(date)) params.set('requestDate', date);
     return `/operations?${params.toString()}`;
}

export function requestReturnUrl(value: unknown): string {
     if (typeof value !== 'string') return '/operations';
     return value === '/operations' || value.startsWith('/operations?') ? value : '/operations';
}