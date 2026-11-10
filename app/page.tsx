import Image from "next/image";
import CityForm from "./explore/city-form";

export default function Home() {
  return (
    <div className="flex flex-1 items-center justify-center px-6 py-16">
      <main className="flex w-full max-w-md flex-col items-center text-center">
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
          complete a quick four question survey to learn about your personal
          coffee flavor palette and discover recommended beans from local
          roasters
        </p>
        <div className="mt-8 w-full">
          <CityForm />
        </div>
      </main>
    </div>
  );
}
