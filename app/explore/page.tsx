import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";
import CityForm from "./city-form";

export const metadata: Metadata = {
  title: "what city are you in? · find ur coffee",
};

export default function ExplorePage() {
  return (
    <div className="flex flex-1 items-center justify-center px-6 py-16">
      <main className="flex w-full max-w-lg flex-col items-center text-center">
        <Link href="/" aria-label="Back to home">
          <Image
            src="/bunny-sketch.png"
            alt=""
            width={160}
            height={160}
            className="h-auto w-24"
          />
        </Link>
        <h1 className="mt-4 font-display text-3xl font-semibold tracking-wide text-foreground sm:text-4xl">
          what city are you in?
        </h1>
        <div className="mt-8 w-full">
          <CityForm />
        </div>
      </main>
    </div>
  );
}
