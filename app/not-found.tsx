// Flat 404, shared by unknown routes and wrong edit codes.

export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4">
      <div className="flex items-center gap-2">
        <span className="block size-3 border border-ink bg-accent" />
        <span className="font-bold tracking-widest">DUMP</span>
      </div>
      <p className="text-sm">404 — nothing here</p>
    </div>
  );
}
