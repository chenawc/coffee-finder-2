"use client";

import Image from "next/image";
import Link from "next/link";
import { trackEvent } from "@/lib/analytics";

export default function Home() {
  return (
    <div className="flex flex-1 items-center justify-center px-6 py-16">
      <main className="flex flex-col items-center text-center">
        <Image
          src="/bunny-sketch.png"
          alt="A chubby bunny holding a coffee bean"
          width={320}
          height={320}
          priority
          className="h-auto w-56 sm:w-72"
        />
        <h1 className="mt-2 font-display text-4xl font-semibold tracking-wide text-foreground sm:text-5xl">
          find ur coffee
        </h1>
        <p className="mt-4 max-w-md text-base leading-relaxed text-foreground/55">
          learn about your personal coffee taste and discover beans from local
          roasters
        </p>
        <Link
          href="/explore"
          onClick={() => trackEvent("begin_explore")}
          className="mt-8 inline-flex cursor-pointer rounded-full bg-terracotta px-8 py-3 font-sans text-base font-semibold text-cream shadow-sm transition-colors hover:bg-terracotta-hover"
        >
          begin exploring
        </Link>
      </main>
    </div>
  );
}
