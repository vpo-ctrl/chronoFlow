import React, { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { format } from "date-fns";
import { Clock, Calendar as CalendarIcon, Trash2, AlertTriangle, Download, Plus } from "lucide-react";
import { buildEmployeeOvertimeData, generateAndDownloadEmployeeExcel } from "../../lib/overtimeExport";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { base44 } from "@/api/base44Client";
import AdminAddEntryDialog from "./AdminAddEntryDialog";

export default function EmployeeDetails({ employee, dateRange, onDeleteComplete, employeeSettings }) {
  const [isDeleting, setIsDeleting] = useState(false);
  const [showAddEntry, setShowAddEntry] = useState(false);
  const [customDateRange, setCustomDateRange] = useState({
    start: null,
    end: null
  });

  if (!employee) return null;

  const handleAddEntry = async (entryData) => {
    await base44.entities.TimeEntry.create({
      ...entryData,
      employee_email: employee.email,
      notes: entryData.notes || `Added by admin for ${employee.name}`,
    });
    onDeleteComplete();
  };

  const handleDeleteAllLogs = async () => {
    setIsDeleting(true);
    try {
      for (const entry of employee.entries) {
        await base44.entities.TimeEntry.delete(entry.id);
      }
      onDeleteComplete();
    } catch (error) {
      console.error("Error deleting logs:", error);
    }
    setIsDeleting(false);
  };

  const effectiveDateRange = customDateRange.start && customDateRange.end
    ? customDateRange
    : dateRange;

  const filteredEntries = employee.entries.filter(entry => {
    if (!entry.check_out) return false;
    const entryDate = new Date(entry.check_in);
    if (effectiveDateRange.start) {
      if (entryDate < new Date(effectiveDateRange.start)) return false;
    }
    if (effectiveDateRange.end) {
      const endDate = new Date(effectiveDateRange.end);
      endDate.setHours(23, 59, 59, 999);
      if (entryDate > endDate) return false;
    }
    return true;
  });

  const totalFilteredHours = filteredEntries.reduce((sum, entry) => sum + (entry.duration_hours || 0), 0);

  const handleExport = async () => {
    if (!filteredEntries.length) return;
    const { rows, totals } = buildEmployeeOvertimeData(filteredEntries, effectiveDateRange, employeeSettings);
    const safeName = (employee.name || employee.email).replace(/[^a-zA-Z0-9\u0590-\u05FF]/g, "_");
    await generateAndDownloadEmployeeExcel(rows, totals, `${safeName}-overtime-${format(effectiveDateRange.start || new Date(), "yyyy-MM-dd")}.xlsx`);
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center gap-3 pr-8">
        <div className="w-12 h-12 bg-gradient-to-br from-indigo-500 to-purple-500 rounded-xl flex items-center justify-center shadow-lg flex-shrink-0">
          <span className="text-white font-bold text-lg">
            {employee.name[0].toUpperCase()}
          </span>
        </div>
        <div className="min-w-0">
          <h2 className="text-lg font-semibold text-slate-900 truncate">{employee.name}</h2>
          <div className="flex items-center gap-2 text-sm text-slate-500">
            <span className="truncate">{employee.email}</span>
            {employee.location && (
              <>
                <span>•</span>
                <span className="font-medium">{employee.location}</span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Action toolbar */}
      <div className="flex items-center gap-2 flex-wrap">
        <Button variant="outline" size="sm" onClick={() => setShowAddEntry(true)} className="gap-1">
          <Plus className="w-4 h-4" /> Add Entry
        </Button>
        <Button variant="outline" size="sm" onClick={handleExport} className="gap-1">
          <Download className="w-4 h-4" /> Export
        </Button>
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button variant="outline" size="sm" className="gap-1 text-red-600 hover:text-red-700">
              <Trash2 className="w-4 h-4" /> Delete All
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle className="flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-red-500" />
                Delete All Time Logs?
              </AlertDialogTitle>
              <AlertDialogDescription>
                This will permanently delete all {employee.totalEntries} time entries for {employee.name}.
                This action cannot be undone.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={handleDeleteAllLogs}
                disabled={isDeleting}
                className="bg-red-500 hover:bg-red-600"
              >
                {isDeleting ? "Deleting..." : "Delete All"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>

      {/* Custom Date Range Filter */}
      <div className="p-4 bg-slate-50 rounded-lg border border-slate-200">
        <div className="flex items-center justify-between mb-3">
          <span className="text-sm font-semibold text-slate-700">Filter by Date Range</span>
          {(customDateRange.start || customDateRange.end) && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setCustomDateRange({ start: null, end: null })}
              className="text-xs"
            >
              Clear
            </Button>
          )}
        </div>
        <div className="flex gap-2">
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline" size="sm" className="flex-1">
                <CalendarIcon className="w-4 h-4 mr-2" />
                {customDateRange.start ? format(new Date(customDateRange.start), "MMM d, yyyy") : "Start Date"}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0">
              <Calendar
                mode="single"
                selected={customDateRange.start}
                onSelect={(date) => setCustomDateRange({ ...customDateRange, start: date })}
              />
            </PopoverContent>
          </Popover>

          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline" size="sm" className="flex-1">
                <CalendarIcon className="w-4 h-4 mr-2" />
                {customDateRange.end ? format(new Date(customDateRange.end), "MMM d, yyyy") : "End Date"}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0">
              <Calendar
                mode="single"
                selected={customDateRange.end}
                onSelect={(date) => setCustomDateRange({ ...customDateRange, end: date })}
              />
            </PopoverContent>
          </Popover>
        </div>
        {(customDateRange.start || customDateRange.end) && (
          <p className="text-xs text-slate-500 mt-2">
            Showing {filteredEntries.length} sessions
          </p>
        )}
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-4">
        <div className="p-4 rounded-lg bg-gradient-to-br from-indigo-50 to-purple-50 border border-indigo-100">
          <p className="text-xs text-slate-600 mb-1">Total Hours</p>
          <p className="text-2xl font-bold text-slate-900">
            {totalFilteredHours.toFixed(1)}h
          </p>
        </div>
        <div className="p-4 rounded-lg bg-gradient-to-br from-blue-50 to-cyan-50 border border-blue-100">
          <p className="text-xs text-slate-600 mb-1">Sessions</p>
          <p className="text-2xl font-bold text-slate-900">
            {filteredEntries.length}
          </p>
        </div>
      </div>

      {/* Entry List */}
      <div>
        <h4 className="text-sm font-semibold text-slate-700 mb-3 flex items-center gap-2">
          <Clock className="w-4 h-4" />
          Recent Entries
        </h4>
        <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
          {filteredEntries.length === 0 ? (
            <p className="text-sm text-slate-500 text-center py-4">
              No entries found for selected date range
            </p>
          ) : (
            filteredEntries
              .sort((a, b) => new Date(b.check_in) - new Date(a.check_in))
              .map((entry) => (
                <div
                  key={entry.id}
                  className="p-3 rounded-lg border transition-colors bg-white border-slate-200 hover:border-indigo-300"
                >
                  <div className="flex justify-between items-start mb-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-slate-500">
                        {format(new Date(entry.check_in), "MMM d, yyyy")}
                      </span>
                    </div>
                    <Badge variant="secondary" className="text-xs">
                      {entry.duration_hours?.toFixed(1)}h
                    </Badge>
                  </div>
                  <div className="flex items-center gap-2 text-sm text-slate-700">
                    <span>{format(new Date(entry.check_in), "HH:mm")}</span>
                    <span className="text-slate-400">→</span>
                    <span>
                      {entry.check_out
                        ? format(new Date(entry.check_out), "HH:mm")
                        : "Active"}
                    </span>
                  </div>
                  {entry.notes && (
                    <p className="text-xs text-slate-500 mt-1">{entry.notes}</p>
                  )}
                </div>
              ))
          )}
        </div>
      </div>

      <AdminAddEntryDialog
        open={showAddEntry}
        onClose={() => setShowAddEntry(false)}
        onSave={handleAddEntry}
        employeeName={employee.name}
      />
    </div>
  );
}