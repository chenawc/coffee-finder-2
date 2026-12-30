"use client";

import Link from "next/link";

export default function CityPageError({ retry }: { retry: () => void }) {
  return (
    <div className="flex flex-1 items-center justify-center px-6 py-16">
      <main className="flex w-full max-w-md flex-col items-center text-center">
        <p className="font-display text-2xl font-semibold tracking-wide text-foreground">
          we&apos;re still digging up roasters. give it a minute n try again
        </p>
        <button
          type="button"
          onClick={() => retry()}
          className="mt-8 cursor-pointer rounded-full bg-terracotta px-8 py-3 font-sans text-base font-semibold text-cream shadow-sm transition-colors hover:bg-terracotta-hover"
        >
          try again
        </button>
        <Link
          href="/"
          className="mt-4 rounded-full border border-[#2c1810]/10 bg-[#f3e6d4] px-8 py-3 font-sans text-base font-semibold text-foreground shadow-sm transition-colors hover:bg-[#ead9c4]"
        >
          back home
        </Link>
      </main>
    </div>
  );
}
