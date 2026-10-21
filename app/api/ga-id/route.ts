import { isGaId } from "@/lib/analytics-id";

export const dynamic = "force-dynamic";

export async function GET() {
  const id = (
    process.env["GA_MEASUREMENT_ID"] ||
    process.env["NEXT_PUBLIC_GA_MEASUREMENT_ID"] ||
    ""
  ).trim();
  const ok = isGaId(id);
  console.log(`[ga] measurement id ${ok ? "loaded" : "missing"}`);
  return Response.json({ id: ok ? id : "" });
}
