// Flat 404, shared by unknown routes and wrong edit codes.

import { Brand } from "@/components/brand";

export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4">
      <Brand />
      <p className="text-sm">404 — nothing here</p>
    </div>
  );
}
