import React, { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { format } from "date-fns";
import { Loader2 } from "lucide-react";
import DateTimePicker from "@/components/ui/DateTimePicker";
import { validateTimeEntry } from "@/lib/timeValidation";

export default function UpdateRequestDialog({ entry, open, onClose, onSubmit, isNewEntry = false }) {
  const [requestedCheckIn, setRequestedCheckIn] = useState("");
  const [requestedCheckOut, setRequestedCheckOut] = useState("");
  const [reason, setReason] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");

  React.useEffect(() => {
    if (open) {
      if (isNewEntry) {
        setRequestedCheckIn("");
        setRequestedCheckOut("");
      } else if (entry) {
        setRequestedCheckIn(entry.check_in ? format(new Date(entry.check_in), "yyyy-MM-dd'T'HH:mm") : "");
        setRequestedCheckOut(entry.check_out ? format(new Date(entry.check_out), "yyyy-MM-dd'T'HH:mm") : "");
      }
      setReason("");
      setError("");
    }
  }, [entry, open, isNewEntry]);

  const handleSubmit = async () => {
    if (!reason.trim() || !requestedCheckIn || !requestedCheckOut) return;
    const { valid, error } = validateTimeEntry(requestedCheckIn, requestedCheckOut);
    if (!valid) {
      setError(error);
      return;
    }
    setError("");
    setIsSubmitting(true);
    await onSubmit({
      time_entry_id: isNewEntry ? "new_entry" : entry.id,
      original_check_in: isNewEntry ? null : entry.check_in,
      original_check_out: isNewEntry ? null : entry.check_out,
      requested_check_in: new Date(requestedCheckIn).toISOString(),
      requested_check_out: new Date(requestedCheckOut).toISOString(),
      reason: reason.trim(),
    });
    setIsSubmitting(false);
    onClose();
  };

  if (!isNewEntry && !entry) return null;

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{isNewEntry ? "Request New Time Entry" : "Request Time Update"}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-4">
          {isNewEntry ? (
            <div className="bg-blue-50 rounded-lg p-3 text-sm">
              <p className="font-medium text-blue-800">
                Add hours for a day you missed or forgot to clock in.
              </p>
            </div>
          ) : entry ? (
            <div className="bg-slate-50 rounded-lg p-3 text-sm">
              <p className="text-slate-500 mb-1">Current entry:</p>
              <p className="font-medium text-slate-800">
                {format(new Date(entry.check_in), "MMM d, yyyy")} — {format(new Date(entry.check_in), "HH:mm")} to{" "}
                {entry.check_out ? format(new Date(entry.check_out), "HH:mm") : "Active"}
              </p>
            </div>
          ) : null}

          <div className="space-y-4">
            <DateTimePicker
              label="New Check-In"
              value={requestedCheckIn}
              onChange={(v) => { setRequestedCheckIn(v); setError(""); }}
            />
            <DateTimePicker
              label="New Check-Out"
              value={requestedCheckOut}
              onChange={(v) => { setRequestedCheckOut(v); setError(""); }}
            />
          </div>

          <div className="space-y-2">
            <Label>Reason for update *</Label>
            <Textarea
              placeholder="Please explain why you need this time entry updated..."
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={3}
            />
          </div>
          {error && (
            <p className="text-sm text-red-600 font-medium">{error}</p>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={!reason.trim() || !requestedCheckIn || !requestedCheckOut || isSubmitting}
            className="bg-gradient-to-r from-indigo-600 to-purple-600"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Sending...
              </>
            ) : (
              "Submit Request"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}