"use client";

export default function AdminError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="glass rounded-3xl p-6">
      <h1 className="text-xl font-semibold">This page couldn&apos;t load</h1>
      <p className="mt-2 text-chalk/80">
        The database didn&apos;t answer. Check your connection, then try again.
      </p>
      <button
        type="button"
        onClick={reset}
        className="mt-5 min-h-11 rounded-full bg-sun px-5 font-semibold text-night cursor-pointer"
      >
        Try again
      </button>
    </div>
  );
}
