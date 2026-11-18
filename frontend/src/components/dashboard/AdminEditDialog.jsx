import React, { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { format } from "date-fns";
import { Loader2 } from "lucide-react";
import DateTimePicker from "@/components/ui/DateTimePicker";
import { validateTimeEntry } from "@/lib/timeValidation";

export default function AdminEditDialog({ entry, open, onClose, onSave }) {
  const [checkIn, setCheckIn] = useState("");
  const [checkOut, setCheckOut] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");

  React.useEffect(() => {
    if (entry && open) {
      setCheckIn(entry.check_in ? format(new Date(entry.check_in), "yyyy-MM-dd'T'HH:mm") : "");
      setCheckOut(entry.check_out ? format(new Date(entry.check_out), "yyyy-MM-dd'T'HH:mm") : "");
      setError("");
    }
  }, [entry, open]);

  const handleSave = async () => {
    if (!checkIn || !checkOut) return;
    const { valid, error } = validateTimeEntry(checkIn, checkOut);
    if (!valid) {
      setError(error);
      return;
    }
    setError("");
    setIsSaving(true);
    await onSave(entry.id, {
      check_in: new Date(checkIn).toISOString(),
      check_out: new Date(checkOut).toISOString(),
      duration_hours: (new Date(checkOut) - new Date(checkIn)) / 3600000,
    });
    setIsSaving(false);
    onClose();
  };

  if (!entry) return null;

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Edit Time Entry</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <div className="bg-slate-50 rounded-lg p-3 text-sm">
            <p className="text-slate-500 mb-1">Current entry:</p>
            <p className="font-medium text-slate-800">
              {format(new Date(entry.check_in), "MMM d, yyyy")} — {format(new Date(entry.check_in), "HH:mm")} to{" "}
              {entry.check_out ? format(new Date(entry.check_out), "HH:mm") : "Active"}
            </p>
          </div>

          <div className="space-y-4">
            <DateTimePicker
              label="Check-In"
              value={checkIn}
              onChange={(v) => { setCheckIn(v); setError(""); }}
            />
            <DateTimePicker
              label="Check-Out"
              value={checkOut}
              onChange={(v) => { setCheckOut(v); setError(""); }}
            />
          </div>
          {error && (
            <p className="text-sm text-red-600 font-medium">{error}</p>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={isSaving}>
            Cancel
          </Button>
          <Button
            onClick={handleSave}
            disabled={!checkIn || !checkOut || isSaving}
            className="bg-gradient-to-r from-indigo-600 to-purple-600"
          >
            {isSaving ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Saving...
              </>
            ) : (
              "Save Changes"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}