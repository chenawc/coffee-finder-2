import type { Metadata } from "next";
import RoastersRedirect from "./roasters-redirect";

export const metadata: Metadata = {
  title: "your local roasters · find ur coffee",
  robots: { index: false },
};

export default function RoastersPage() {
  return <RoastersRedirect />;
}
