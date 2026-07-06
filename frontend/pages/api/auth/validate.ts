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
        // For now, just parse the JWT manually to get claims
        // In production, validate with backend or use a library like jsonwebtoken
        const parts = token.split('.');
        if (parts.length !== 3) return null;

        const decoded = JSON.parse(Buffer.from(parts[1], 'base64').toString());
        return {
            employeeId: decoded.employeeId,
            username: decoded.username,
            role: decoded.role,
            email: decoded.email,
        };
    } catch {
        return null;
    }
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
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
