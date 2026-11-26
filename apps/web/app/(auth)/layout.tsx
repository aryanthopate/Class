import type { ReactNode } from "react";
import Link from "next/link";
import { GraduationCap } from "lucide-react";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4 py-12">
      <Link href="/" className="mb-8 flex items-center gap-2.5">
        <div className="flex size-10 items-center justify-center rounded-lg bg-primary text-white shadow-sm">
          <GraduationCap className="size-5" />
        </div>
        <div>
          <span className="block text-lg font-bold tracking-tight text-foreground">
            Classefy
          </span>
          <span className="block text-[11px] text-muted-foreground">
            One Classroom. Everything Connected.
          </span>
        </div>
      </Link>
      <div className="w-full max-w-md rounded-xl border border-border bg-card p-6 shadow-sm sm:p-8">
        {children}
      </div>
    </div>
  );
}
