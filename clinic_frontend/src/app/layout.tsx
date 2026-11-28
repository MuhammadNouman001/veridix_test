import type { Metadata } from "next";
import Navbar from "@/components/Navbar";
import "./globals.css";

export const metadata: Metadata = {
  title: "CarePlus Clinic — Patient Appointment Booker",
  description:
    "Book your clinic visit online in seconds. Choose a specialist, pick an available 30-minute time slot, and manage your appointments.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col bg-slate-50 text-slate-900">
        <Navbar />
        <main className="flex-1">{children}</main>
        <footer className="border-t border-slate-200 bg-white py-5 text-center text-xs text-slate-500">
          CarePlus Clinic · Open Monday – Saturday, 9:00 AM – 5:00 PM (Closed Sundays)
        </footer>
      </body>
    </html>
  );
}
