import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { format } from "date-fns";
import { Clock, Pencil, AlertTriangle, AlertCircle, Trash2 } from "lucide-react";

const LONG_SHIFT_HOURS = 8.5;

function getEntryFlags(entry, dayEntries) {
  const start = new Date(entry.check_in);
  const end = entry.check_out ? new Date(entry.check_out) : new Date();
  const overlaps = dayEntries.some((other) => {
    if (other.id === entry.id) return false;
    if (!other.check_out) return false;
    return start < new Date(other.check_out) && new Date(other.check_in) < end;
  });
  const isLong = (entry.duration_hours || 0) > LONG_SHIFT_HOURS;
  return { overlaps, isLong };
}

export default function HoursList({ entries, onRequestUpdate, onDelete, canDelete = false, title = "My Hours" }) {
  const groupedEntries = entries.reduce((groups, entry) => {
    const date = format(new Date(entry.check_in), "yyyy-MM-dd");
    if (!groups[date]) groups[date] = [];
    groups[date].push(entry);
    return groups;
  }, {});

  const sortedDates = Object.keys(groupedEntries).sort((a, b) => b.localeCompare(a));

  if (entries.length === 0) {
    return (
      <Card className="border-0 shadow-lg bg-white/80 backdrop-blur-sm">
        <CardContent className="p-12 text-center">
          <Clock className="w-12 h-12 text-slate-300 mx-auto mb-4" />
          <p className="text-slate-500 text-lg">No completed time entries yet.</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border-0 shadow-xl bg-white/80 backdrop-blur-sm">
      <CardHeader className="border-b border-slate-100 pb-4">
        <CardTitle className="flex items-center gap-2 text-xl">
          <Clock className="w-5 h-5 text-indigo-600" />
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        {sortedDates.map((date) => {
          const dayEntries = groupedEntries[date];
          const dayTotal = dayEntries.reduce((sum, e) => sum + (e.duration_hours || 0), 0);

          return (
            <div key={date} className="border-b border-slate-100 last:border-b-0">
              <div className="flex items-center justify-between px-6 py-3 bg-slate-50/80">
                <span className="font-semibold text-slate-700 text-sm">
                  {format(new Date(date), "EEEE, MMMM d, yyyy")}
                </span>
                <Badge className="bg-indigo-100 text-indigo-700 border-0 font-semibold">
                  {dayTotal.toFixed(1)}h total
                </Badge>
              </div>
              {dayEntries.map((entry) => {
                const flags = getEntryFlags(entry, dayEntries);
                return (
                <div
                  key={entry.id}
                  className="flex items-center justify-between px-6 py-4 hover:bg-slate-50/50 transition-colors"
                >
                  <div className="flex items-center gap-4">
                    <div className="w-2 h-2 rounded-full bg-indigo-500"></div>
                    <div>
                      <div className="flex items-center gap-2 text-sm">
                        <span className="font-medium text-slate-900">
                          {format(new Date(entry.check_in), "HH:mm")}
                        </span>
                        <span className="text-slate-400">→</span>
                        <span className="font-medium text-slate-900">
                          {entry.check_out ? format(new Date(entry.check_out), "HH:mm") : "Active"}
                        </span>
                      </div>
                      {entry.notes && (
                        <p className="text-xs text-slate-500 mt-1">{entry.notes}</p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    {flags.overlaps && (
                      <Badge className="bg-amber-100 text-amber-700 border-0 text-xs gap-1">
                        <AlertTriangle className="w-3 h-3" />
                        Overlap
                      </Badge>
                    )}
                    {flags.isLong && (
                      <Badge className="bg-orange-100 text-orange-700 border-0 text-xs gap-1">
                        <AlertCircle className="w-3 h-3" />
                        &gt;8.5h
                      </Badge>
                    )}
                    <span className="text-sm font-semibold text-slate-700">
                      {entry.duration_hours ? `${entry.duration_hours.toFixed(1)}h` : "—"}
                    </span>
                    {entry.check_out && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => onRequestUpdate(entry)}
                        className="text-slate-400 hover:text-indigo-600 h-8 w-8 p-0"
                      >
                        <Pencil className="w-4 h-4" />
                      </Button>
                    )}
                    {canDelete && onDelete && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => onDelete(entry)}
                        className="text-slate-400 hover:text-red-600 h-8 w-8 p-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    )}
                  </div>
                </div>
                );
              })}
            </div>
          );
        })}
        <div className="flex items-center justify-between px-6 py-4 bg-gradient-to-r from-indigo-50 to-purple-50">
          <span className="font-bold text-slate-800 text-sm">Monthly Total</span>
          <span className="text-lg font-bold text-indigo-700">
            {entries.reduce((sum, e) => sum + (e.duration_hours || 0), 0).toFixed(1)}h
          </span>
        </div>
      </CardContent>
    </Card>
  );
}