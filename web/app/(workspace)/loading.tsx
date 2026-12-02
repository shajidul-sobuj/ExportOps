export default function WorkspaceLoading() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-surface-1 border border-line" />
          <div className="space-y-2">
            <div className="h-6 w-44 rounded-lg bg-surface-1" />
            <div className="h-3.5 w-64 rounded bg-surface-1" />
          </div>
        </div>
        <div className="h-9 w-32 rounded-xl bg-surface-1" />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="h-28 rounded-2xl bg-surface-1 border border-line" />
        <div className="h-28 rounded-2xl bg-surface-1 border border-line" />
        <div className="h-28 rounded-2xl bg-surface-1 border border-line" />
        <div className="h-28 rounded-2xl bg-surface-1 border border-line" />
      </div>

      <div className="h-64 rounded-2xl bg-surface-1 border border-line" />
    </div>
  );
}
