import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { serverEnv } from "@/lib/server-env";

// Deploy check page: confirms a change made in Claude Code reaches production.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "deploy test · find ur coffee",
  robots: { index: false, follow: false },
};

export default function TestPage() {
  const commit = serverEnv("RAILWAY_GIT_COMMIT_SHA").slice(0, 7) || "local";
  const environment = serverEnv("RAILWAY_ENVIRONMENT_NAME") || "local dev";
  const renderedAt = new Date().toISOString().replace("T", " ").slice(0, 19);

  return (
    <div className="flex flex-1 items-center justify-center px-6 py-16">
      <main className="flex w-full max-w-md flex-col items-center text-center">
        <Image
          src="/bunny-excited.png"
          alt="An excited bunny"
          width={240}
          height={240}
          className="h-auto w-40"
        />
        <h1 className="mt-2 font-display text-3xl font-semibold tracking-wide text-foreground">
          deploy test passed
        </h1>
        <p className="mt-3 text-base leading-relaxed text-foreground/55">
          this page was built with claude code and shipped through github and
          railway
        </p>
        <dl className="mt-6 w-full rounded-2xl border border-foreground/10 bg-white/60 px-5 py-4 text-left text-sm">
          <div className="flex justify-between py-1">
            <dt className="text-foreground/55">commit</dt>
            <dd className="font-mono">{commit}</dd>
          </div>
          <div className="flex justify-between py-1">
            <dt className="text-foreground/55">environment</dt>
            <dd>{environment}</dd>
          </div>
          <div className="flex justify-between py-1">
            <dt className="text-foreground/55">rendered (UTC)</dt>
            <dd className="font-mono">{renderedAt}</dd>
          </div>
        </dl>
        <Link
          href="/"
          className="mt-8 rounded-full bg-foreground px-6 py-3 font-semibold text-cream transition hover:bg-foreground/85"
        >
          back home
        </Link>
      </main>
    </div>
  );
}
