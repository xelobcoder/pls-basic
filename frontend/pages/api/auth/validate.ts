import { NextApiRequest, NextApiResponse } from 'next';
import { API_CONFIG } from '@/config/api';

interface DecodeTokenResponse {
    employeeId: number;
    username: string;
    role: string;
    email: string;
}

/**
 * Validate and get user info from JWT token stored in cookie
 */
export async function validateToken(token: string): Promise<DecodeTokenResponse | null> {
    if (!token) return null;

    try {
        const base = process.env.PLS_BACKEND_URL || process.env.NEXT_PUBLIC_API_URL?.trim() || API_CONFIG.getBaseURL();
        const response = await fetch(`${base.replace(/\/+$/, '')}/session`, {
            headers: {
                Authorization: `Bearer ${token}`,
                ...(process.env.PLS_DESKTOP_TOKEN ? { 'X-PLS-Desktop-Key': process.env.PLS_DESKTOP_TOKEN } : {}),
            },
            signal: AbortSignal.timeout(10000),
            cache: 'no-store',
        });
        if (!response.ok) return null;
        return await response.json() as DecodeTokenResponse;
    } catch {
        return null;
    }
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');

    if (req.method !== 'GET') {
        return res.status(405).json({ error: 'Method not allowed' });
    }

    try {
        const token = req.cookies['auth-token'];

        if (!token) {
            return res.status(401).json({ authenticated: false });
        }

        const user = await validateToken(token);

        if (!user) {
            const isHttps = req.headers['x-forwarded-proto'] === 'https';
            res.setHeader(
                'Set-Cookie',
                `auth-token=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT${isHttps ? '; Secure' : ''}`
            );
            return res.status(401).json({ authenticated: false });
        }

        return res.status(200).json({
            authenticated: true,
            user,
        });
    } catch (error) {
        console.error('Validation error:', error);
        return res.status(500).json({ error: 'An error occurred during validation' });
    }
}
