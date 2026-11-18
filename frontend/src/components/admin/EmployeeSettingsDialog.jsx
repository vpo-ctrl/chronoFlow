import React, { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

import { ScrollArea } from "@/components/ui/scroll-area";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Search, Settings2 } from "lucide-react";
import { base44 } from "@/api/base44Client";

const dayOptions = [
  { value: "sunday", label: "יום א (Sunday)" },
  { value: "monday", label: "יום ב (Monday)" },
  { value: "tuesday", label: "יום ג (Tuesday)" },
  { value: "wednesday", label: "יום ד (Wednesday)" },
  { value: "thursday", label: "יום ה (Thursday)" },
  { value: "friday", label: "יום שישי (Friday)" },
  { value: "saturday", label: "יום שבת (Saturday)" },
];

// Map legacy values to new lowercase format
const legacyNumberToName = {
  0: "sunday", 1: "monday", 2: "tuesday", 3: "wednesday",
  4: "thursday", 5: "friday", 6: "saturday",
};
const capitalizedToLower = {
  "Sunday": "sunday", "Monday": "monday", "Tuesday": "tuesday", "Wednesday": "wednesday",
  "Thursday": "thursday", "Friday": "friday", "Saturday": "saturday",
};

function resolveRestDayValue(val) {
  if (typeof val === "number") return legacyNumberToName[val] || "saturday";
  if (typeof val === "string" && capitalizedToLower[val]) return capitalizedToLower[val];
  if (typeof val === "string" && dayOptions.some(d => d.value === val)) return val;
  return "saturday";
}

function resolveWorkweekType(val) {
  // Map legacy contract_type values to new workweek_type values
  if (val === "6_days") return "6_day_workweek";
  if (val === "5_days") return "5_day_workweek";
  if (val === "5_day_workweek" || val === "6_day_workweek") return val;
  return "5_day_workweek";
}

export default function EmployeeSettingsDialog({ users, onUpdate }) {
  const [search, setSearch] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const [savingId, setSavingId] = useState(null);

  const filteredUsers = users.filter(
    (u) =>
      (u.email || "").toLowerCase().includes(search.toLowerCase()) ||
      (u.full_name || "").toLowerCase().includes(search.toLowerCase())
  );

  const handleChange = async (userId, field, value) => {
    setSavingId(userId);
    const data = {};
    if (field === "workweek_type") data.workweek_type = value;
    if (field === "weekly_rest_day") data.weekly_rest_day = value;
    await base44.entities.User.update(userId, data);
    onUpdate();
    setSavingId(null);
  };

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button
          variant="outline"
          className="gap-2 border-purple-200 text-purple-700 hover:bg-purple-50"
        >
          <Settings2 className="w-4 h-4" />
          Employee Settings
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-3xl max-h-[85vh] flex flex-col bg-white">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-xl">
            <Settings2 className="w-5 h-5 text-purple-600" />
            Employee Contract Settings
          </DialogTitle>
          <DialogDescription>
            Set workweek type and weekly rest day for each employee. Rest day hours receive premium pay rates.
          </DialogDescription>
        </DialogHeader>

        <div className="relative my-4">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <Input
            placeholder="Search employees..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>

        <ScrollArea className="flex-1 -mr-4 pr-4 h-[400px]">
          <div className="space-y-3">
            {filteredUsers.map((user) => (
              <div
                key={user.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between p-4 rounded-lg border border-slate-100 bg-slate-50/50 gap-3"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-slate-900 truncate">
                    {user.display_name || user.full_name || "Unnamed"}
                  </p>
                  <p className="text-sm text-slate-500 truncate">{user.email}</p>
                </div>

                <div className="flex items-center gap-3 flex-shrink-0">
                  <Select
                    value={resolveWorkweekType(user.workweek_type || user.contract_type)}
                    onValueChange={(v) => handleChange(user.id, "workweek_type", v)}
                    disabled={savingId === user.id}
                  >
                    <SelectTrigger className="w-40">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="5_day_workweek">5 Days/Week</SelectItem>
                      <SelectItem value="6_day_workweek">6 Days/Week</SelectItem>
                    </SelectContent>
                  </Select>

                  <Select
                    value={resolveRestDayValue(user.weekly_rest_day || user.rest_day)}
                    onValueChange={(v) => handleChange(user.id, "weekly_rest_day", v)}
                    disabled={savingId === user.id}
                  >
                    <SelectTrigger className="w-48">
                      <SelectValue placeholder="Rest Day" />
                    </SelectTrigger>
                    <SelectContent>
                      {dayOptions.map((d) => (
                        <SelectItem key={d.value} value={d.value}>
                          {d.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            ))}
          </div>
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
}