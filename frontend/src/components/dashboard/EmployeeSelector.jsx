import React from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Users } from "lucide-react";

export default function EmployeeSelector({ users, selectedEmail, onSelect }) {
  return (
    <div className="flex items-center gap-3">
      <div className="p-2 rounded-lg bg-indigo-100">
        <Users className="w-4 h-4 text-indigo-600" />
      </div>
      <Select value={selectedEmail} onValueChange={onSelect}>
        <SelectTrigger className="w-64 bg-white">
          <SelectValue placeholder="Select employee" />
        </SelectTrigger>
        <SelectContent>
          {users.map((u) => (
            <SelectItem key={u.email} value={u.email}>
              {u.display_name || u.full_name || u.email}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}