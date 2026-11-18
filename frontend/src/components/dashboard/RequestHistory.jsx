import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";
import { FileText } from "lucide-react";

const statusStyles = {
  pending: "bg-yellow-100 text-yellow-800",
  approved: "bg-green-100 text-green-800",
  rejected: "bg-red-100 text-red-800",
};

export default function RequestHistory({ requests }) {
  if (!requests || requests.length === 0) return null;

  return (
    <Card className="border-0 shadow-xl bg-white/80 backdrop-blur-sm mt-6">
      <CardHeader className="border-b border-slate-100 pb-4">
        <CardTitle className="flex items-center gap-2 text-xl">
          <FileText className="w-5 h-5 text-indigo-600" />
          My Update Requests
        </CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        {requests.map((req) => (
          <div
            key={req.id}
            className="flex items-center justify-between px-6 py-4 border-b border-slate-100 last:border-b-0 hover:bg-slate-50/50"
          >
            <div>
              <p className="text-sm font-medium text-slate-900">
                {req.original_check_in
                  ? format(new Date(req.original_check_in), "MMM d, yyyy — HH:mm")
                  : "N/A"}
              </p>
              <p className="text-xs text-slate-500 mt-1 max-w-xs truncate">{req.reason}</p>
            </div>
            <Badge className={statusStyles[req.status] || statusStyles.pending}>
              {req.status}
            </Badge>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}