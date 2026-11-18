import React, { useMemo } from "react";
import { format, setHours, setMinutes } from "date-fns";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";

export default function DateTimePicker({ label, value, onChange }) {
  const parsed = useMemo(() => {
    if (!value) return { dateStr: "", hour: "09", minute: "00" };
    const d = new Date(value);
    if (isNaN(d.getTime())) return { dateStr: "", hour: "09", minute: "00" };
    const hour = String(d.getHours()).padStart(2, "0");
    const minute = String(d.getMinutes()).padStart(2, "0");
    const dateStr = format(d, "yyyy-MM-dd");
    return { dateStr, hour, minute };
  }, [value]);

  const emit = (dateStr, hour, minute) => {
    if (!dateStr) return;
    const h24 = parseInt(hour);
    const [y, mo, d] = dateStr.split("-").map(Number);
    const combined = new Date(y, mo - 1, d, h24, parseInt(minute));
    onChange(format(combined, "yyyy-MM-dd'T'HH:mm"));
  };

  return (
    <div className="space-y-1">
      {label && <Label className="text-xs font-medium text-slate-600">{label}</Label>}
      <div className="flex gap-1.5 items-center">
        <Input
          type="date"
          value={parsed.dateStr}
          onChange={(e) => emit(e.target.value, parsed.hour, parsed.minute)}
          className="h-8 text-xs px-2 w-[130px]"
        />
        <Select value={parsed.hour} onValueChange={(v) => emit(parsed.dateStr, v, parsed.minute)}>
          <SelectTrigger className="h-8 w-[62px] text-xs px-2">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {Array.from({ length: 24 }, (_, i) => String(i).padStart(2, "0")).map(h => (
              <SelectItem key={h} value={h} className="text-xs">{h}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <span className="text-slate-400 text-xs">:</span>
        <Select value={parsed.minute} onValueChange={(v) => emit(parsed.dateStr, parsed.hour, v)}>
          <SelectTrigger className="h-8 w-[62px] text-xs px-2">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {Array.from({ length: 60 }, (_, i) => String(i).padStart(2, "0")).map(m => (
              <SelectItem key={m} value={m} className="text-xs">{m}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}