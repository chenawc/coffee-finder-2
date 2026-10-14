import type { Metadata } from "next";
import MatchingWait from "./matching-wait";

export const metadata: Metadata = {
  title: "finding ur coffee · find ur coffee",
};

export default function MatchingPage() {
  return (
    <div className="flex flex-1 items-center justify-center px-6 py-16">
      <MatchingWait />
    </div>
  );
}
