import { NextApiRequest, NextApiResponse } from 'next';

export default function handler(req: NextApiRequest, res: NextApiResponse) {
    if (req.method !== 'POST') {
        return res.status(405).json({ error: 'Method not allowed' });
    }

    try {
        // Clear auth-token cookie
        const isHttps = req.headers['x-forwarded-proto'] === 'https';
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
        res.setHeader(
            'Set-Cookie',
            `auth-token=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT${isHttps ? '; Secure' : ''}`
        );

        return res.status(200).json({ success: true, message: 'Logged out successfully' });
    } catch (error) {
        console.error('Logout error:', error);
        return res.status(500).json({ error: 'An error occurred during logout' });
    }
}
