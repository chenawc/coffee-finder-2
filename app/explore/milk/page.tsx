import type { Metadata } from "next";
import MilkPicker from "./milk-picker";

export const metadata: Metadata = {
  title: "u like milk or nah? · find ur coffee",
};

export default function MilkPage() {
  return (
    <div className="flex flex-1 items-center justify-center px-6 py-16">
      <main className="flex w-full max-w-2xl flex-col items-center text-center">
        <h1 className="font-display text-3xl font-semibold tracking-wide text-foreground sm:text-4xl">
          u like milk or nah?
        </h1>
        <MilkPicker />
      </main>
    </div>
  );
}
