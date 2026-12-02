export default function WorkspaceLoading() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="h-8 w-48 rounded-lg bg-surface-1" />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="h-24 rounded-xl bg-surface-1" />
        <div className="h-24 rounded-xl bg-surface-1" />
        <div className="h-24 rounded-xl bg-surface-1" />
        <div className="h-24 rounded-xl bg-surface-1" />
      </div>
      <div className="h-64 rounded-2xl bg-surface-1" />
    </div>
  );
}
