import { readServerGaId, isGaId } from "@/lib/analytics-id";

export const dynamic = "force-dynamic";

export async function GET() {
  const id = readServerGaId();
  return Response.json({ id: isGaId(id) ? id : "" });
}
