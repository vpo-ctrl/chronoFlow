import React, { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";
import { Bell, Check, X, Loader2, AlertTriangle, AlertCircle } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";
import { validateTimeEntry } from "@/lib/timeValidation";

const LONG_SHIFT_HOURS = 8.5;

function getRequestFlags(request, entries) {
  const start = new Date(request.requested_check_in);
  const end = new Date(request.requested_check_out);
  const empEmail = request.employee_email;
  const overlaps = entries.some((e) => {
    const ownerEmail = e.employee_email || e.created_by;
    if (ownerEmail !== empEmail) return false;
    if (e.id === request.time_entry_id) return false;
    if (!e.check_in || !e.check_out) return false;
    return start < new Date(e.check_out) && new Date(e.check_in) < end;
  });
  const duration = (end - start) / 3600000;
  const isLong = duration > LONG_SHIFT_HOURS;
  const v = validateTimeEntry(request.requested_check_in, request.requested_check_out);
  const invalid = !v.valid;
  return { overlaps, isLong, invalid, invalidReason: v.error };
}

export default function PendingRequests({ requests, onUpdate, allEntries = [] }) {
  const [processingId, setProcessingId] = useState(null);
  const { toast } = useToast();

  const pendingRequests = requests.filter(r => r.status === "pending");

  const handleAction = async (request, action) => {
    if (action === "approved") {
      const { valid, error } = validateTimeEntry(request.requested_check_in, request.requested_check_out);
      if (!valid) {
        toast({
          title: "Cannot approve invalid request",
          description: error,
          variant: "destructive",
        });
        return;
      }
    }

    setProcessingId(request.id);

    // The backend applies the requested check-in/check-out onto the
    // underlying TimeEntry (or creates one for "new_entry") atomically when
    // the status flips to "approved" — no need to mutate TimeEntry here too.
    await base44.entities.TimeUpdateRequest.update(request.id, { status: action });
    setProcessingId(null);
    onUpdate();
  };

  if (pendingRequests.length === 0) return null;

  return (
    <Card className="border-0 shadow-lg bg-white/80 backdrop-blur-sm mb-8 border-l-4 border-l-amber-400">
      <CardHeader className="p-6 border-b">
        <CardTitle className="text-xl font-bold text-slate-900 flex items-center gap-2">
          <Bell className="w-5 h-5 text-amber-500" />
          Pending Update Requests
          <Badge className="bg-amber-100 text-amber-700 border-0 ml-2">
            {pendingRequests.length}
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        {pendingRequests.map((req) => {
          const flags = getRequestFlags(req, allEntries);
          return (
          <div key={req.id} className="border-b border-slate-100 last:border-b-0 p-5">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
              <div className="space-y-2 flex-1">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-slate-900">
                    {req.employee_name || req.employee_email}
                  </span>
                  {req.time_entry_id === "new_entry" && (
                    <Badge className="bg-blue-100 text-blue-700 border-0 text-xs">New Entry</Badge>
                  )}
                </div>
                <div className="text-sm text-slate-600 space-y-1">
                  {req.original_check_in && (
                    <p>
                      <span className="text-slate-400">Original:</span>{" "}
                      {format(new Date(req.original_check_in), "MMM d, HH:mm")} →{" "}
                      {req.original_check_out ? format(new Date(req.original_check_out), "HH:mm") : "—"}
                    </p>
                  )}
                  <p>
                    <span className="text-slate-400">Requested:</span>{" "}
                    {format(new Date(req.requested_check_in), "MMM d, HH:mm")} →{" "}
                    {format(new Date(req.requested_check_out), "HH:mm")}
                  </p>
                  {(flags.invalid || flags.overlaps || flags.isLong) && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {flags.invalid && (
                        <Badge className="bg-red-100 text-red-700 border-0 text-xs gap-1">
                          <AlertCircle className="w-3 h-3" />
                          {flags.invalidReason || "Invalid times"}
                        </Badge>
                      )}
                      {flags.overlaps && (
                        <Badge className="bg-amber-100 text-amber-700 border-0 text-xs gap-1">
                          <AlertTriangle className="w-3 h-3" />
                          Overlaps existing entry
                        </Badge>
                      )}
                      {flags.isLong && (
                        <Badge className="bg-orange-100 text-orange-700 border-0 text-xs gap-1">
                          <AlertCircle className="w-3 h-3" />
                          Shift over 8.5h
                        </Badge>
                      )}
                    </div>
                  )}
                  <p className="text-slate-500 italic">"{req.reason}"</p>
                </div>
                <p className="text-xs text-slate-400">
                  Submitted {format(new Date(req.created_date), "MMM d, yyyy 'at' HH:mm")}
                </p>
              </div>
              <div className="flex gap-2 shrink-0">
                <Button
                  size="sm"
                  onClick={() => handleAction(req, "approved")}
                  disabled={!!processingId || flags.invalid}
                  className="bg-green-600 hover:bg-green-700 gap-1"
                >
                  {processingId === req.id ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : (
                    <Check className="w-3 h-3" />
                  )}
                  Approve
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleAction(req, "rejected")}
                  disabled={!!processingId}
                  className="text-red-600 border-red-200 hover:bg-red-50 gap-1"
                >
                  <X className="w-3 h-3" />
                  Reject
                </Button>
              </div>
            </div>
          </div>
          );
        })}
      </CardContent>
    </Card>
  );
}