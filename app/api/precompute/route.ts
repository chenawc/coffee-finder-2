import { timingSafeEqual } from "node:crypto";
import { connection } from "next/server";
import { clientIp, isUnlimitedIp } from "@/lib/match-limit";
import {
  getPrecomputeStatus,
  isPrecomputeJob,
  runMonthlyPrecompute,
} from "@/lib/precompute";
import { envChecks, serverEnv } from "@/lib/server-env";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 21600;

function runtimeEnv(name: string) {
  return serverEnv(name);
}

function normalizeSecret(value: string) {
  return value.replace(/^\uFEFF/, "").trim().replace(/^['"]|['"]$/g, "").trim();
}

function cronSecret() {
  return normalizeSecret(runtimeEnv("CRON_SECRET"));
}

function secretsMatch(expected: string, given: string) {
  const left = Buffer.from(expected);
  const right = Buffer.from(given);
  if (left.length === 0 || left.length !== right.length) {
    return false;
  }
  return timingSafeEqual(left, right);
}

function providedSecret(request: Request, bodyToken = "") {
  const header = request.headers.get("authorization") ?? "";
  const bearer = header.match(/^Bearer\s+(.+)$/i)?.[1] ?? "";
  const fromHeader =
    normalizeSecret(bearer) ||
    normalizeSecret(request.headers.get("x-cron-secret") ?? "");
  if (fromHeader) {
    return fromHeader;
  }
  return normalizeSecret(bodyToken);
}

function authorize(request: Request, bodyToken = "") {
  const expected = cronSecret();
  const given = providedSecret(request, bodyToken);
  if (!expected) {
    if (isUnlimitedIp(clientIp(request))) {
      return { ok: true, reason: "local" as const };
    }
    return { ok: false, reason: "server-secret-missing" as const };
  }
  if (!given) {
    return { ok: false, reason: "request-secret-missing" as const };
  }
  if (!secretsMatch(expected, given)) {
    return { ok: false, reason: "mismatch" as const };
  }
  return { ok: true, reason: "ok" as const };
}

function unauthorized(reason: string, request: Request) {
  const checks = envChecks();
  console.warn("[precompute] unauthorized", {
    reason,
    ip: clientIp(request),
    ...checks,
  });
  return Response.json({ error: "unauthorized", reason, checks }, { status: 401 });
}

function bodyToken(body: unknown) {
  if (!body || typeof body !== "object") {
    return "";
  }
  const token = (body as { token?: unknown }).token;
  return typeof token === "string" ? token : "";
}

export async function GET(request: Request) {
  await connection();
  const auth = authorize(request);
  if (!auth.ok) {
    return unauthorized(auth.reason, request);
  }
  return Response.json(getPrecomputeStatus());
}

export async function POST(request: Request) {
  await connection();
  const body: unknown = await request.json().catch(() => ({}));
  const auth = authorize(request, bodyToken(body));
  if (!auth.ok) {
    return unauthorized(auth.reason, request);
  }

  const current = getPrecomputeStatus();
  if (current.running) {
    return Response.json(current, { status: 409 });
  }

  const job = isPrecomputeJob(
    body && typeof body === "object"
      ? (body as { phase?: unknown }).phase
      : undefined,
  )
    ? (body as { phase: "all" | "inventory" | "combos" }).phase
    : "all";

  void runMonthlyPrecompute(job);

  return Response.json(
    {
      accepted: true,
      job,
      ...getPrecomputeStatus(),
    },
    { status: 202 },
  );
}
