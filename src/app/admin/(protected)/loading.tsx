export default function AdminLoading() {
  return (
    <div role="status" aria-label="Loading">
      <div className="skeleton h-10 w-64 max-w-full rounded-2xl" />
      <div className="mt-8 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="glass h-64 rounded-3xl" />
        <div className="glass h-64 rounded-3xl" />
      </div>
    </div>
  );
}
