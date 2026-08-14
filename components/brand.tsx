// Flat brand mark shared by the preview header, the editor header and the 404.

export function Brand() {
  return (
    <div className="flex items-center gap-2">
      <span className="block size-3 border border-ink bg-accent" />
      <span className="font-bold tracking-widest">DUMP</span>
    </div>
  );
}
