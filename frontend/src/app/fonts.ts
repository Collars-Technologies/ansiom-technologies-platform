import { Inter, Noto_Sans_Devanagari, Space_Grotesk } from "next/font/google";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const grotesk = Space_Grotesk({ subsets: ["latin"], variable: "--font-grotesk" });
// Not preloaded: browsers fetch it only on pages that contain Hindi letters.
const hindi = Noto_Sans_Devanagari({ subsets: ["devanagari"], variable: "--font-hindi", preload: false });

export const fontVariables = `${inter.variable} ${grotesk.variable} ${hindi.variable}`;
