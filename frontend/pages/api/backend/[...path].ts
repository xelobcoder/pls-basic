import type { NextApiRequest, NextApiResponse } from 'next';
import { API_CONFIG } from '@/config/api';

export const config = { api: { bodyParser: false, responseLimit: '20mb' } };

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
     const segments = req.query.path;
     if (!Array.isArray(segments) || segments.some(segment => /[\\/\u0000?#]/.test(segment) || segment === '.' || segment === '..')) {
          return res.status(400).json({ error: 'Invalid API path' });
     }
     if (!['GET', 'POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method || '')) {
          return res.status(405).json({ error: 'Method not allowed' });
     }
     if (req.headers.origin && new URL(req.headers.origin).host !== req.headers.host) {
          return res.status(403).json({ error: 'Untrusted request origin' });
     }
     const isSetup = segments.length === 1 && segments[0] === 'setup' && ['GET', 'POST'].includes(req.method || '');
     const isPublicTheme = segments.length === 2 && segments[0] === 'appearance' && segments[1] === 'theme' && req.method === 'GET';
     const token = req.cookies['auth-token'];
     if (!isSetup && !isPublicTheme && !token) return res.status(401).json({ error: 'Sign in to continue' });
     try {
          const base = process.env.PLS_BACKEND_URL || process.env.NEXT_PUBLIC_API_URL?.trim() || API_CONFIG.getBaseURL();
          const destination = new URL(`${base.replace(/\/+$/, '')}/${segments.map(encodeURIComponent).join('/')}`);
          destination.search = new URL(req.url || '', 'http://localhost').search;
          const headers: Record<string, string> = {};
          if (req.headers['content-type']) headers['Content-Type'] = req.headers['content-type'];
          if (token) headers.Authorization = `Bearer ${token}`;
          if (process.env.PLS_DESKTOP_TOKEN) headers['X-PLS-Desktop-Key'] = process.env.PLS_DESKTOP_TOKEN;
          const chunks: Buffer[] = [];
          let size = 0;
          for await (const chunk of req) {
               const buffer = Buffer.from(chunk);
               size += buffer.length;
               if (size > 20 * 1024 * 1024) return res.status(413).json({ error: 'Request is too large' });
               chunks.push(buffer);
          }
          const response = await fetch(destination, {
               method: req.method,
               headers,
               body: size ? Buffer.concat(chunks) : undefined,
               signal: AbortSignal.timeout(30000),
               redirect: 'error',
          });
          if (segments.length === 1 && segments[0] === 'appearance' && response.status === 404) {
               return res.status(503).json({ error: 'The running Go backend is out of date. Restart the Go service to load appearance settings; existing records are unchanged.' });
          }
          res.setHeader('Cache-Control', 'no-store');
          res.setHeader('Content-Type', response.headers.get('content-type') || 'application/json');
          return res.status(response.status).send(Buffer.from(await response.arrayBuffer()));
     } catch {
          return res.status(502).json({ error: 'The local laboratory service is unavailable. Restart the application; existing records are unchanged.' });
     }
}