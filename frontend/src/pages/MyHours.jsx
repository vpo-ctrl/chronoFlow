import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { format, startOfWeek, startOfMonth, endOfMonth, subMonths } from "date-fns";
import { Clock, Calendar, TrendingUp, Plus, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useToast } from "@/components/ui/use-toast";

import HoursList from "../components/dashboard/HoursList";
import UpdateRequestDialog from "../components/dashboard/UpdateRequestDialog";
import RequestHistory from "../components/dashboard/RequestHistory";
import AdminEditDialog from "../components/dashboard/AdminEditDialog";
import EmployeeSelector from "../components/dashboard/EmployeeSelector";

export default function MyHours() {
  const [user, setUser] = useState(null);
  const [entries, setEntries] = useState([]);
  const [requests, setRequests] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [editingEntry, setEditingEntry] = useState(null);
  const [adminEditingEntry, setAdminEditingEntry] = useState(null);
  const [isAddingNew, setIsAddingNew] = useState(false);
  const [selectedMonth, setSelectedMonth] = useState(new Date());
  const [allUsers, setAllUsers] = useState([]);
  const [viewingEmail, setViewingEmail] = useState(null);
  const { toast } = useToast();

  useEffect(() => {
    loadData();
  }, [viewingEmail]);

  const loadData = async () => {
    setIsLoading(true);
    const currentUser = await base44.auth.me();
    setUser(currentUser);

    const targetEmail = viewingEmail || currentUser.email;

    const [entriesResult, requestsResult, assignedResult, usersResult] = await Promise.allSettled([
      base44.entities.TimeEntry.filter({ created_by: targetEmail }, "-check_in", 200),
      base44.entities.TimeUpdateRequest.filter({ employee_email: currentUser.email }, "-created_date", 50),
      base44.entities.TimeEntry.filter({ employee_email: targetEmail }, "-check_in", 200),
      currentUser.role === "admin" ? base44.entities.User.list() : Promise.resolve(null),
    ]);

    const ownedEntries = entriesResult.status === "fulfilled" ? entriesResult.value : [];
    const userRequests = requestsResult.status === "fulfilled" ? requestsResult.value : [];
    const assignedEntries = assignedResult.status === "fulfilled" ? assignedResult.value : [];

    if (currentUser.role === "admin") {
      if (usersResult.status === "fulfilled" && usersResult.value) {
        setAllUsers(usersResult.value);
      } else {
        // Fallback: build user list from entries using employee_name
        const userMap = {};
        [...ownedEntries, ...assignedEntries].forEach(e => {
          const email = e.employee_email || e.created_by;
          if (!email) return;
          if (!userMap[email]) {
            userMap[email] = { email, full_name: e.employee_name || email.split("@")[0], display_name: e.employee_name || "" };
          } else if (e.employee_name && !userMap[email].display_name) {
            userMap[email].full_name = e.employee_name;
            userMap[email].display_name = e.employee_name;
          }
        });
        setAllUsers(Object.values(userMap));
      }
      if (!viewingEmail) setViewingEmail(currentUser.email);
    }

    // Merge owned entries and entries assigned via employee_email, deduplicate by id
    const merged = [...ownedEntries, ...assignedEntries];
    const uniqueEntries = Array.from(new Map(merged.map(e => [e.id, e])).values());
    setEntries(uniqueEntries.filter((e) => e.check_out));
    setRequests(userRequests);
    setIsLoading(false);
  };

  const handleSubmitRequest = async (requestData) => {
    // The backend sends the admin notification email itself (to whatever
    // address is configured in Settings), right after the insert.
    await base44.entities.TimeUpdateRequest.create({
      ...requestData,
      employee_email: user.email,
      employee_name: user.full_name || user.email,
      status: "pending",
    });

    toast({
      title: "Request Submitted",
      description: "Your time update request has been sent to your manager.",
      duration: 2000,
    });

    await loadData();
  };

  const handleAdminSave = async (entryId, data) => {
    await base44.entities.TimeEntry.update(entryId, data);
    toast({
      title: "Entry Updated",
      description: "The time entry has been updated successfully.",
      duration: 2000,
    });
    await loadData();
  };

  const handleDeleteEntry = async (entry) => {
    if (!window.confirm("Delete this time entry? This action cannot be undone.")) return;
    await base44.entities.TimeEntry.delete(entry.id);
    toast({
      title: "Entry Deleted",
      description: "The time entry has been removed.",
      duration: 2000,
    });
    await loadData();
  };

  const isViewingOther = user?.role === "admin" && viewingEmail && viewingEmail !== user.email;

  // Stats
  const now = new Date();
  const weekStart = startOfWeek(now);
  const monthStart = startOfMonth(now);

  const weekHours = entries
    .filter((e) => new Date(e.check_in) >= weekStart)
    .reduce((s, e) => s + (e.duration_hours || 0), 0);

  const monthHours = entries
    .filter((e) => new Date(e.check_in) >= monthStart)
    .reduce((s, e) => s + (e.duration_hours || 0), 0);

  const totalHours = entries.reduce((s, e) => s + (e.duration_hours || 0), 0);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-slate-200 border-t-indigo-600 rounded-full animate-spin"></div>
      </div>
    );
  }

  const stats = [
    { label: "This Week", value: `${weekHours.toFixed(1)}h`, icon: Calendar, gradient: "from-blue-500 to-cyan-500" },
    { label: "This Month", value: `${monthHours.toFixed(1)}h`, icon: Clock, gradient: "from-indigo-500 to-purple-500" },
    { label: "All Time", value: `${totalHours.toFixed(1)}h`, icon: TrendingUp, gradient: "from-purple-500 to-pink-500" },
  ];

  return (
    <div className="min-h-screen p-4 md:p-8">
      <div className="max-w-4xl mx-auto">
        <div className="flex flex-col sm:flex-row justify-between items-start gap-4 mb-8">
          <div>
            <h1 className="text-4xl font-bold text-slate-900 tracking-tight mb-2">
              {isViewingOther ? `${allUsers.find(u => u.email === viewingEmail)?.display_name || allUsers.find(u => u.email === viewingEmail)?.full_name || viewingEmail}'s Hours` : "My Hours"}
            </h1>
            <p className="text-slate-500 text-lg">
              {isViewingOther ? "Viewing employee hours (admin)" : "View your work hours and request corrections"}
            </p>
          </div>
          {!isViewingOther && (
            <Button
              onClick={() => setIsAddingNew(true)}
              className="bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 gap-2"
            >
              <Plus className="w-4 h-4" />
              Add Hours
            </Button>
          )}
        </div>

        {user?.role === "admin" && allUsers.length > 0 && (
          <div className="mb-6">
            <EmployeeSelector
              users={allUsers}
              selectedEmail={viewingEmail}
              onSelect={setViewingEmail}
            />
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
          {stats.map((stat) => (
            <Card key={stat.label} className="border-0 shadow-lg bg-white/80 backdrop-blur-sm">
              <CardContent className="p-5 flex items-center gap-4">
                <div className={`p-3 rounded-xl bg-gradient-to-br ${stat.gradient} shadow-lg`}>
                  <stat.icon className="w-5 h-5 text-white" />
                </div>
                <div>
                  <p className="text-xs font-medium text-slate-500">{stat.label}</p>
                  <p className="text-2xl font-bold text-slate-900">{stat.value}</p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="flex items-center justify-between mb-4">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setSelectedMonth(subMonths(selectedMonth, 1))}
            className="gap-1"
          >
            <ChevronLeft className="w-4 h-4" />
            Previous
          </Button>
          <span className="font-semibold text-slate-700">
            {format(selectedMonth, "MMMM yyyy")}
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setSelectedMonth(new Date(Math.min(subMonths(selectedMonth, -1).getTime(), new Date().getTime())))}
            disabled={format(selectedMonth, "yyyy-MM") === format(new Date(), "yyyy-MM")}
            className="gap-1"
          >
            Next
            <ChevronRight className="w-4 h-4" />
          </Button>
        </div>

        <HoursList
          entries={entries.filter(e => {
            const d = new Date(e.check_in);
            const mStart = startOfMonth(selectedMonth);
            const mEnd = endOfMonth(selectedMonth);
            return d >= mStart && d <= mEnd;
          })}
          onRequestUpdate={isViewingOther ? setAdminEditingEntry : setEditingEntry}
          onDelete={handleDeleteEntry}
          canDelete={user?.role === "admin"}
          title={isViewingOther ? "Employee Hours" : "My Hours"}
        />

        {!isViewingOther && <RequestHistory requests={requests} />}

        <UpdateRequestDialog
          key={isAddingNew ? "new" : editingEntry?.id || "empty"}
          entry={editingEntry}
          open={!!editingEntry || isAddingNew}
          onClose={() => { setEditingEntry(null); setIsAddingNew(false); }}
          onSubmit={handleSubmitRequest}
          isNewEntry={isAddingNew}
        />

        <AdminEditDialog
          entry={adminEditingEntry}
          open={!!adminEditingEntry}
          onClose={() => setAdminEditingEntry(null)}
          onSave={handleAdminSave}
        />
      </div>
    </div>
  );
}