import React, { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Loader2 } from "lucide-react";
import DateTimePicker from "@/components/ui/DateTimePicker";
import { validateTimeEntry } from "@/lib/timeValidation";

export default function AdminAddEntryDialog({ open, onClose, onSave, employeeName }) {
  const [checkIn, setCheckIn] = useState("");
  const [checkOut, setCheckOut] = useState("");
  const [notes, setNotes] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");

  const handleSave = async () => {
    if (!checkIn || !checkOut) return;
    const { valid, error } = validateTimeEntry(checkIn, checkOut);
    if (!valid) {
      setError(error);
      return;
    }
    setError("");
    setIsSaving(true);
    const checkInDate = new Date(checkIn);
    const checkOutDate = new Date(checkOut);
    const durationHours = (checkOutDate - checkInDate) / 3600000;

    await onSave({
      check_in: checkInDate.toISOString(),
      check_out: checkOutDate.toISOString(),
      duration_hours: durationHours,
      notes: notes.trim() || undefined,
    });

    setIsSaving(false);
    setCheckIn("");
    setCheckOut("");
    setNotes("");
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Add Time Entry for {employeeName}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-4">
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
          <div className="space-y-2">
            <Label>Notes (optional)</Label>
            <Textarea
              placeholder="Add notes for this entry..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
            />
          </div>
          {checkIn && checkOut && new Date(checkOut) > new Date(checkIn) && (
            <div className="bg-indigo-50 rounded-lg p-3 text-sm text-indigo-700">
              Duration: {((new Date(checkOut) - new Date(checkIn)) / 3600000).toFixed(1)} hours
            </div>
          )}
          {error && (
            <p className="text-sm text-red-600 font-medium">{error}</p>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={isSaving}>Cancel</Button>
          <Button
            onClick={handleSave}
            disabled={!checkIn || !checkOut || isSaving}
            className="bg-gradient-to-r from-indigo-600 to-purple-600"
          >
            {isSaving ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Saving...</> : "Add Entry"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}