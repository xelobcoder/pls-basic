import { NextApiRequest, NextApiResponse } from 'next';
import { API_CONFIG } from '@/config/api';

interface LoginRequest {
    username: string;
    password: string;
}

interface LoginResponse {
    token: string;
    user: {
        employeeId: number;
        username: string;
        role: string;
        email: string;
    };
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
    if (req.method !== 'POST') {
        return res.status(405).json({ error: 'Method not allowed' });
    }

    try {
        const { username, password } = req.body as LoginRequest;

        if (!username || !password) {
            return res.status(400).json({ error: 'Username and password are required' });
        }

        // Call backend login endpoint
        const base = process.env.PLS_BACKEND_URL || process.env.NEXT_PUBLIC_API_URL?.trim() || API_CONFIG.getBaseURL();
        const backendUrl = `${base.replace(/\/+$/, '')}/login`;
        const backendResponse = await fetch(backendUrl, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                ...(process.env.PLS_DESKTOP_TOKEN ? { 'X-PLS-Desktop-Key': process.env.PLS_DESKTOP_TOKEN } : {}),
            },
            body: JSON.stringify({ username, password }),
            signal: AbortSignal.timeout(15000),
        });

        if (!backendResponse.ok) {
            let errorMessage = 'Login failed';
            try {
                const errorData = await backendResponse.json();
                errorMessage = errorData.error || 'Invalid credentials';
            } catch {
                errorMessage = 'Invalid credentials';
            }
            return res.status(401).json({ error: errorMessage });
        }

        const loginData: LoginResponse = await backendResponse.json();

        // Set HTTP-only cookie with JWT token
        const isHttps = req.headers['x-forwarded-proto'] === 'https';
        res.setHeader('Cache-Control', 'no-store');
        res.setHeader(
            'Set-Cookie',
            `auth-token=${loginData.token}; Path=/; HttpOnly; SameSite=Lax${isHttps ? '; Secure' : ''}`
        );

        // Return user data (without token)
        return res.status(200).json({
            success: true,
            user: loginData.user,
        });
    } catch (error) {
        console.error('Login error:', error);
        return res.status(500).json({ error: 'An error occurred during login' });
    }
}
