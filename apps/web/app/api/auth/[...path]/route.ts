import { createNeonAuth } from "@neon/auth/next/server";
export const dynamic = "force-dynamic";
type Context = { params: Promise<{ path: string[] }> };
async function handle(request: Request, context: Context) {
  if (!process.env.NEON_AUTH_BASE_URL || !process.env.NEON_AUTH_COOKIE_SECRET) {
    return Response.json({ message: "Logowanie nie zostało jeszcze skonfigurowane." }, { status: 503 });
  }
  const auth = createNeonAuth({ baseUrl: process.env.NEON_AUTH_BASE_URL,
    cookies: { secret: process.env.NEON_AUTH_COOKIE_SECRET } });
  const handlers = auth.handler();
  const method = request.method as keyof typeof handlers;
  return handlers[method](request, context);
}
export { handle as GET, handle as POST, handle as PUT, handle as PATCH, handle as DELETE };
