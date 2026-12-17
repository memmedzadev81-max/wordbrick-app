/**
 * Netlify funksiyası: saytın /api/* sorğularını qəbul edir və
 * api/routes.ts-dəki eyni marşrutlara ötürür (lokal Express serveri ilə eyni məntiq).
 */
import { routes, healthPayload, checkRateLimit, RATE_LIMIT_MESSAGE, type ApiResponse } from '../../api/routes.ts';

// Telefon proqramı (APK) sorğuları "https://localhost" ünvanından göndərir.
// Brauzer qaydalarına (CORS) görə bu ünvana açıq icazə verməliyik.
const APP_ORIGINS = ['https://localhost', 'http://localhost', 'capacitor://localhost'];
function jsonResponse(status: number, data: unknown, corsHeaders: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', ...corsHeaders },
  });
}

export default async (req: Request, context: { ip?: string }): Promise<Response> => {
  const { pathname } = new URL(req.url);

  const origin = req.headers.get('origin') || '';
  const corsHeaders: Record<string, string> = APP_ORIGINS.includes(origin)
    ? {
        'Access-Control-Allow-Origin': origin,
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
        Vary: 'Origin',
      }
    : {};

  // Brauzerin ilkin yoxlama sorğusu (preflight)
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  if (pathname === '/api/health' && req.method === 'GET') {
    return jsonResponse(200, healthPayload(), corsHeaders);
  }

  const handler = routes[pathname];
  if (!handler) {
    return jsonResponse(404, { error: 'Belə API ünvanı yoxdur' }, corsHeaders);
  }
  if (req.method !== 'POST') {
    return jsonResponse(405, { error: 'Yalnız POST sorğusu qəbul olunur' }, corsHeaders);
  }

  if (!checkRateLimit(context?.ip || req.headers.get('x-nf-client-connection-ip') || 'unknown')) {
    return jsonResponse(429, { error: RATE_LIMIT_MESSAGE }, corsHeaders);
  }

  const raw = await req.text();
  if (raw.length > 1_000_000) {
    return jsonResponse(413, { error: 'Sorğu çox böyükdür' }, corsHeaders);
  }
  let body: unknown = {};
  try {
    body = raw ? JSON.parse(raw) : {};
  } catch {
    return jsonResponse(400, { error: 'Yanlış JSON formatı' }, corsHeaders);
  }

  // Express-in res.status().json() üslubunu təqlid edən kiçik adapter
  let statusCode = 200;
  let payload: unknown = null;
  const res: ApiResponse = {
    status(code: number) {
      statusCode = code;
      return res;
    },
    json(data: unknown) {
      payload = data;
      return data;
    },
  };

  await handler({ body }, res);
  return jsonResponse(statusCode, payload, corsHeaders);
};

export const config = {
  path: ['/api/health', '/api/gemini/*'],
};
