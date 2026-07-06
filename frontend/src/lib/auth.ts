/**
 * Authentication API Client
 * Handles all authentication-related API calls
 */

import { API_CONFIG } from '@/config/api';

export interface LoginRequest {
    username: string;
    password: string;
}

export interface LoginResponse {
    token: string;
    user: {
        employeeId: number;
        username: string;
        role: string;
        email: string;
    };
}

export interface LoginErrorResponse {
    error: string;
}

export interface AuthUser {
    employeeId: number;
    username: string;
    role: string;
    email: string;
    token: string;
    loginTime: string;
}

const AUTH_TOKEN_KEY = 'primebasic-auth-token';
const AUTH_USER_KEY = 'primebasic-auth-user';

export async function loginUser(credentials: LoginRequest): Promise<LoginResponse> {
    const endpoint = API_CONFIG.getEndpoint('login');

    const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify(credentials),
    });

    if (!response.ok) {
        let errorMessage = 'Login failed';
        try {
            const errorData = (await response.json()) as LoginErrorResponse;
            errorMessage = errorData.error || 'Login failed';
        } catch {
            // If JSON parsing fails, use default error message
            errorMessage = 'Login failed';
        }
        throw new Error(errorMessage);
    }

    return response.json() as Promise<LoginResponse>;
}

/**
 * Store authentication data in localStorage
 */
export function storeAuthData(token: string, user: LoginResponse['user']): void {
    if (typeof window === 'undefined') return;

    localStorage.setItem(AUTH_TOKEN_KEY, token);
    localStorage.setItem(AUTH_USER_KEY, JSON.stringify({
        ...user,
        token,
        loginTime: new Date().toISOString(),
    }));
}

/**
 * Get stored authentication token
 */
export function getAuthToken(): string | null {
    if (typeof window === 'undefined') return null;
    return localStorage.getItem(AUTH_TOKEN_KEY);
}

/**
 * Get stored authenticated user
 */
export function getAuthUser(): AuthUser | null {
    if (typeof window === 'undefined') return null;

    const stored = localStorage.getItem(AUTH_USER_KEY);
    if (!stored) return null;

    try {
        return JSON.parse(stored) as AuthUser;
    } catch {
        return null;
    }
}

/**
 * Clear authentication data
 */
export function clearAuthData(): void {
    if (typeof window === 'undefined') return;

    localStorage.removeItem(AUTH_TOKEN_KEY);
    localStorage.removeItem(AUTH_USER_KEY);
}

/**
 * Check if user is authenticated
 */
export function isAuthenticated(): boolean {
    return !!getAuthToken() && !!getAuthUser();
}

/**
 * Fetch wrapper that automatically adds JWT auth header
 */
export async function authenticatedFetch(
    endpoint: string,
    options: RequestInit = {}
): Promise<Response> {
    const token = getAuthToken();

    if (!token) {
        throw new Error('No authentication token found');
    }

    const headers = {
        'Content-Type': 'application/json',
        ...(options.headers || {}),
    };

    return fetch(endpoint, {
        ...options,
        headers: {
            ...headers,
            'Authorization': `Bearer ${token}`,
        },
    });
}
