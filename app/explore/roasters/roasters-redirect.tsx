"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { directoryPath } from "@/lib/city-pages";
import { loadCity } from "@/lib/storage";

/** The old directory address. The chosen city is only known in the browser. */
export default function RoastersRedirect() {
  const router = useRouter();

  useEffect(() => {
    router.replace(directoryPath(loadCity()));
  }, [router]);

  return null;
}
