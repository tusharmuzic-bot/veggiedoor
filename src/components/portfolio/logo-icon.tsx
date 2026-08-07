import * as React from "react";
import { cn } from "@/lib/utils";

export default function LogoIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn("size-6", className)}
    >
      <path d="M11 20A7 7 0 0 1 11 6A7 7 0 0 1 11 20Z" />
      <path d="M11 9L11 9" />
      <path d="M11 13L11 13" />
      <path d="M11 17L11 17" />
      <path d="M11 2L11 6" />
      <path d="M15 3L13.5 6" />
      <path d="M7 3L8.5 6" />
    </svg>
  );
}