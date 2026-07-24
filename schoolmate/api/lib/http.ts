const ALLOWED_ORIGINS = new Set([
  "https://suhang-moa-2026.web.app",
  "https://suhang-moa-2026.firebaseapp.com",
  "https://suhang-moa-schoolmate.web.app",
  "https://suhang-moa-schoolmate.firebaseapp.com",
  "http://127.0.0.1:5173",
  "http://127.0.0.1:5174",
  "http://localhost:5173",
  "http://localhost:5174",
]);

export function corsHeaders(request: Request): HeadersInit {
  const origin = request.headers.get("origin") ?? "";
  return {
    "Access-Control-Allow-Origin": ALLOWED_ORIGINS.has(origin)
      ? origin
      : "https://suhang-moa-schoolmate.web.app",
    "Access-Control-Allow-Headers": "Authorization, Content-Type",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    Vary: "Origin",
  };
}

export function json(request: Request, data: unknown, status = 200) {
  return Response.json(data, { status, headers: corsHeaders(request) });
}

export function apiError(request: Request, message: string, status: number, code: string) {
  return json(request, { error: { message, code } }, status);
}

export function options(request: Request) {
  return new Response(null, { status: 204, headers: corsHeaders(request) });
}
