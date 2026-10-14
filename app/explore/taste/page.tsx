import type { Metadata } from "next";
import TasteSummary from "./taste-summary";

export const metadata: Metadata = {
  title: "ooo we got u · find ur coffee",
};

export default function TastePage() {
  return (
    <div className="flex flex-1 items-center justify-center px-6 py-16">
      <TasteSummary />
    </div>
  );
}
