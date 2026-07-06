import { NextApiRequest, NextApiResponse } from 'next';
import { API_CONFIG } from '@/config/api';

/**
 * Authenticated fetch wrapper for Next.js API routes
 * Automatically forwards the JWT token from cookies to backend requests
 */
export async function forwardAuthenticatedRequest(
    req: NextApiRequest,
    endpoint: string,
    options: RequestInit = {}
): Promise<Response> {
    const token = req.cookies['auth-token'];

    if (!token) {
        throw new Error('No authentication token found');
    }

    const backendUrl = API_CONFIG.getEndpoint(endpoint);

    return fetch(backendUrl, {
        ...options,
        headers: {
            'Content-Type': 'application/json',
            ...(options.headers || {}),
            'Authorization': `Bearer ${token}`,
        },
    });
}

/**
 * Example API route middleware to handle authenticated requests
 */
export async function handleAuthenticatedApi(
    req: NextApiRequest,
    res: NextApiResponse,
    handler: (req: NextApiRequest, res: NextApiResponse) => Promise<void>
) {
    const token = req.cookies['auth-token'];

    if (!token) {
        return res.status(401).json({ error: 'Unauthorized' });
    }

    try {
        await handler(req, res);
    } catch (error) {
        console.error('API error:', error);
        return res.status(500).json({ error: 'An error occurred' });
    }
}
