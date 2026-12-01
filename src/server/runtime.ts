import { timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { Pool } from "pg";
import { isRecord } from "../domain/configurator";
import { ConfiguratorStore } from "./store";

const environment = globalThis as typeof globalThis & { cinemaStore?: ConfiguratorStore };
export const SESSION_COOKIE = "cinema_demo_session";

export function getStore() {
  if (!environment.cinemaStore) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) throw new Error("DATABASE_URL is required");
    const pool = new Pool({ connectionString, max: 5, connectionTimeoutMillis: 5_000 });
    pool.on("error", () => console.error("Idle PostgreSQL connection closed"));
    environment.cinemaStore = new ConfiguratorStore(pool);
  }
  return environment.cinemaStore;
}

export async function getSessionId() {
  return (await cookies()).get(SESSION_COOKIE)?.value ?? null;
}

export function attachSessionCookie(response: NextResponse, request: Request, session: { id: string; expiresAt: Date }) {
  response.cookies.set(SESSION_COOKIE, session.id, {
    httpOnly: true,
    sameSite: "lax",
    secure: new URL(request.url).protocol === "https:" || request.headers.get("x-forwarded-proto") === "https",
    path: "/",
    expires: session.expiresAt,
  });
  return response;
}

export function sharedSystemPublishingEnabled() {
  return (process.env.KINOPLAN_ADMIN_KEY?.length ?? 0) >= 32;
}

export function canPublishSharedSystem(request: Request) {
  const authorization = request.headers.get("authorization");
  if (!sharedSystemPublishingEnabled() || !authorization?.startsWith("Bearer ")) return false;
  const supplied = Buffer.from(authorization.slice(7));
  const expected = Buffer.from(process.env.KINOPLAN_ADMIN_KEY!);
  return supplied.length === expected.length && timingSafeEqual(supplied, expected);
}

export async function readRequest(request: Request): Promise<Record<string, unknown> | null> {
  if (request.headers.get("content-type")?.split(";")[0]?.trim() !== "application/json") return null;
  try {
    const body: unknown = await request.json();
    return isRecord(body) ? body : null;
  } catch (error) {
    if (error instanceof SyntaxError) return null;
    throw error;
  }
}

export function respond(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
}
