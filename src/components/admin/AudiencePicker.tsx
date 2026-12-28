"use client";

import { useState } from "react";
import { matchingFamilies, type Audience, type Family, type FamilyStatus } from "@/lib/audience";
import type { SchoolChoice } from "@/lib/families";

const STATUSES: { id: FamilyStatus; label: string }[] = [
  { id: "active", label: "Active" },
  { id: "paused", label: "Paused" },
  { id: "later", label: "Starting later" },
  { id: "past", label: "Past families" },
];

const toggle = <T,>(list: T[], item: T) =>
  list.includes(item) ? list.filter((x) => x !== item) : [...list, item];

const kidNames = (f: Family) => [...new Set(f.kids.map((k) => k.name))].join(", ");

export default function AudiencePicker({
  families,
  schools,
  optedOut,
  audience,
  onChange,
}: {
  families: Family[];
  schools: SchoolChoice[];
  optedOut: number;
  audience: Audience;
  onChange: (audience: Audience) => void;
}) {
  const [search, setSearch] = useState("");
  const matching = matchingFamilies(families, audience);
  const query = search.trim().toLowerCase();
  const found = query
    ? families
        .filter((f) => !matching.includes(f))
        .filter((f) => `${f.parent} ${f.email} ${kidNames(f)}`.toLowerCase().includes(query))
        .slice(0, 6)
    : [];

  function toggleSchool(school: SchoolChoice) {
    const groupIds = school.groups.map((g) => g.id);
    onChange({
      ...audience,
      classes: toggle(audience.classes.filter((c) => !groupIds.includes(c)), school.id),
    });
  }
  function toggleGroup(school: SchoolChoice, groupId: string) {
    onChange({
      ...audience,
      classes: toggle(audience.classes.filter((c) => c !== school.id), groupId),
    });
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Which families">
        {STATUSES.filter(
          (s) =>
            s.id !== "later" ||
            audience.statuses.includes("later") ||
            families.some((f) => f.kids.some((k) => k.status === "later"))
        ).map((s) => (
          <button
            key={s.id}
            type="button"
            className="chip"
            aria-pressed={audience.statuses.includes(s.id)}
            onClick={() => onChange({ ...audience, statuses: toggle(audience.statuses, s.id) })}
          >
            {s.label}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap gap-2" role="group" aria-label="Which schools">
        <button
          type="button"
          className="chip"
          aria-pressed={audience.classes.length === 0}
          onClick={() => onChange({ ...audience, classes: [] })}
        >
          Every school
        </button>
        {schools.map((s) => (
          <button
            key={s.id}
            type="button"
            className="chip"
            aria-pressed={audience.classes.includes(s.id)}
            onClick={() => toggleSchool(s)}
          >
            {s.name}
          </button>
        ))}
        {schools
          .filter((s) => s.groups.length > 1)
          .flatMap((s) =>
            s.groups.map((g) => (
              <button
                key={g.id}
                type="button"
                className="chip"
                aria-pressed={audience.classes.includes(g.id)}
                onClick={() => toggleGroup(s, g.id)}
              >
                {s.name.split(" ")[0]} {g.label}
              </button>
            ))
          )}
      </div>

      <div>
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Add someone by name"
          aria-label="Add a family by parent, child or email"
          className="admin-field"
        />
        {found.length > 0 && (
          <ul className="mt-2 space-y-1.5">
            {found.map((f) => (
              <li key={f.email}>
                <button
                  type="button"
                  className="glass-row min-h-11 w-full cursor-pointer rounded-2xl px-4 py-2 text-left text-sm"
                  onClick={() => {
                    onChange({
                      ...audience,
                      picked: [...audience.picked, f.email],
                      excluded: audience.excluded.filter((e) => e !== f.email),
                    });
                    setSearch("");
                  }}
                >
                  <span className="font-semibold">Add {f.parent}</span>
                  <span className="text-chalk/70"> ({kidNames(f)})</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {query && found.length === 0 && (
          <p className="mt-2 text-sm text-chalk/75">No one else matches that name.</p>
        )}
      </div>

      <details>
        <summary className="min-h-11 cursor-pointer py-2.5 text-sm font-semibold">
          See or untick families
        </summary>
        <ul className="mt-1 max-h-80 overflow-y-auto pr-2">
          {matching.map((f) => (
            <li key={f.email}>
              <label className="flex min-h-12 cursor-pointer items-center gap-3 border-b border-white/10 py-2 text-sm">
                <input
                  type="checkbox"
                  className="size-5 shrink-0"
                  checked={!audience.excluded.includes(f.email)}
                  onChange={() =>
                    onChange({ ...audience, excluded: toggle(audience.excluded, f.email) })
                  }
                />
                <span className="min-w-0">
                  <span className="block font-semibold">{f.parent}</span>
                  <span className="block truncate text-chalk/70">{kidNames(f)}</span>
                </span>
              </label>
            </li>
          ))}
        </ul>
        {optedOut > 0 && (
          <p className="mt-3 text-sm text-chalk/75">
            {optedOut} unsubscribed {optedOut === 1 ? "parent is" : "parents are"} always left out.
          </p>
        )}
      </details>
    </div>
  );
}
