import { clientIp, isUnlimitedIp } from "@/lib/match-limit";
import {
  getPrecomputeStatus,
  isPrecomputeJob,
  runMonthlyPrecompute,
} from "@/lib/precompute";

export const dynamic = "force-dynamic";
export const maxDuration = 21600;

function cronSecret() {
  return process.env.CRON_SECRET?.trim() ?? "";
}

function providedSecret(request: Request) {
  const header = request.headers.get("authorization") ?? "";
  const bearer = header.match(/^Bearer\s+(.+)$/i)?.[1]?.trim() ?? "";
  if (bearer) {
    return bearer;
  }
  return request.headers.get("x-cron-secret")?.trim() ?? "";
}

function isAuthorized(request: Request) {
  const expected = cronSecret();
  const given = providedSecret(request);
  if (expected) {
    return given === expected;
  }
  return isUnlimitedIp(clientIp(request));
}

export async function GET(request: Request) {
  if (!isAuthorized(request)) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  return Response.json(getPrecomputeStatus());
}

export async function POST(request: Request) {
  if (!isAuthorized(request)) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }

  const current = getPrecomputeStatus();
  if (current.running) {
    return Response.json(current, { status: 409 });
  }

  const body: unknown = await request.json().catch(() => ({}));
  const job =
    body &&
    typeof body === "object" &&
    isPrecomputeJob((body as { phase?: unknown }).phase)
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
