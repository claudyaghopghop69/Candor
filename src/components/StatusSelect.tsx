"use client";
import { useState } from "react";
import { STATUS_LABEL } from "@/lib/labels";
import { Select } from "./ui";

export function StatusSelect({ id, status }: { id: string; status: string }) {
  const [value, setValue] = useState(status); const [saving, setSaving] = useState(false);
  async function change(v: string) {
    const prev = value; setValue(v); setSaving(true);
    const res = await fetch(`/api/applications/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status: v }) });
    setSaving(false); if (!res.ok) setValue(prev);
  }
  return (
    <Select aria-label="Application status" value={value} disabled={saving} onChange={(e) => change(e.target.value)} className="w-auto">
      {Object.entries(STATUS_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
    </Select>
  );
}
