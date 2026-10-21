import type { Metadata } from "next";
import { Fredoka, Nunito } from "next/font/google";
import GoogleAnalytics from "./google-analytics";
import "./globals.css";

const fredoka = Fredoka({
  variable: "--font-fredoka",
  subsets: ["latin"],
});

const nunito = Nunito({
  variable: "--font-nunito",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "find ur coffee",
  description: "Find whole bean coffee from nearby roasters that matches your taste.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${fredoka.variable} ${nunito.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-background text-foreground">
        <GoogleAnalytics />
        {children}
      </body>
    </html>
  );
}
