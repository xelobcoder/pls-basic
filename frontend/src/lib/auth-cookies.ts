/**
 * Client-side authentication library for Next.js API routes
 * Uses HTTP-only cookies for token storage (secure, automatic transmission)
 */

export interface LoginRequest {
    username: string;
    password: string;
}

export interface LoginResponse {
    success: boolean;
    user?: {
        employeeId: number;
        username: string;
        role: string;
        email: string;
    };
    error?: string;
}

export interface ValidationResponse {
    authenticated: boolean;
    user?: {
        employeeId: number;
        username: string;
        role: string;
        email: string;
    };
}

/**
 * Login user via Next.js API route (which validates with Go backend)
 * Token is automatically stored in HTTP-only cookie by backend
 */
export async function loginUser(credentials: LoginRequest): Promise<LoginResponse> {
    try {
        const response = await fetch('/api/auth/login', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(credentials),
        });

        const data = await response.json();

        if (!response.ok) {
            return {
                success: false,
                error: data.error || 'Login failed',
            };
        }

        return {
            success: true,
            user: data.user,
        };
    } catch (error) {
        console.error('Login error:', error);
        return {
            success: false,
            error: 'An error occurred during login. Please try again.',
        };
    }
}

/**
 * Logout user by clearing HTTP-only cookie
 */
export async function logoutUser(): Promise<{ success: boolean }> {
    try {
        await fetch('/api/auth/logout', {
            method: 'POST',
        });
        return { success: true };
    } catch (error) {
        console.error('Logout error:', error);
        return { success: false };
    }
}

/**
 * Validate current session by checking the HTTP-only cookie
 */
export async function validateSession(): Promise<ValidationResponse> {
    try {
        const response = await fetch('/api/auth/validate', {
            method: 'GET',
            credentials: 'include', // Include cookies
            cache: 'no-store',
        });

        const data = await response.json();
        return data;
    } catch (error) {
        console.error('Validation error:', error);
        return { authenticated: false };
    }
}

/**
 * Make authenticated fetch requests with automatic token injection
 * The Next.js API route will add the token from the cookie
 */
export async function authenticatedFetch(endpoint: string, options: RequestInit = {}): Promise<Response> {
    // Note: For backend calls, still use the Next.js API routes
    // This creates a proxy/gateway pattern for better security
    return fetch(`/api${endpoint}`, {
        ...options,
        credentials: 'include', // Include cookies
        headers: {
            'Content-Type': 'application/json',
            ...(options.headers || {}),
        },
    });
}
