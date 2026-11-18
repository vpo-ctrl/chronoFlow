import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Download, Users, Clock, DollarSign, AlertCircle, MapPin, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { startOfMonth, endOfMonth, format, differenceInHours } from "date-fns";
import { buildEmployeeOvertimeData, generateAndDownloadEmployeeExcel, generateAndDownloadAllEmployeesExcel } from "../lib/overtimeExport";

import EmployeeList from "../components/admin/EmployeeList";
import EmployeeDetails from "../components/admin/EmployeeDetails";
import DateRangeFilter from "../components/admin/DateRangeFilter";
import UserManagement from "../components/admin/UserManagement";
import PendingRequests from "../components/admin/PendingRequests";
import EmployeeSettingsDialog from "../components/admin/EmployeeSettingsDialog";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";

export default function AdminDashboard() {
  const [currentUser, setCurrentUser] = useState(null);
  const [allUsers, setAllUsers] = useState([]);
  const [allEntries, setAllEntries] = useState([]);
  const [updateRequests, setUpdateRequests] = useState([]);
  const [selectedEmployee, setSelectedEmployee] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [locationFilter, setLocationFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [dateRange, setDateRange] = useState({
    start: startOfMonth(new Date()),
    end: endOfMonth(new Date())
  });

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setIsLoading(true);
    const user = await base44.auth.me();
    setCurrentUser(user);

    if (user.role !== 'admin') {
      setIsLoading(false);
      return;
    }

    // Load each resource independently so one failure doesn't block the rest
    const [entriesResult, usersResult, requestsResult] = await Promise.allSettled([
      base44.entities.TimeEntry.list("-check_in", 2000),
      base44.entities.User.list(),
      base44.entities.TimeUpdateRequest.list("-created_date", 50)
    ]);
    
    const loadedEntries = entriesResult.status === "fulfilled" ? entriesResult.value : [];
    setAllEntries(loadedEntries);
    
    if (usersResult.status === "fulfilled") {
      setAllUsers(usersResult.value);
    } else {
      // Fallback: build user list from time entries + update requests
      const userMap = {};
      const addName = (email, name) => {
        if (!email) return;
        if (!userMap[email]) {
          userMap[email] = { email, full_name: name || email.split("@")[0], display_name: name || "" };
        } else if (name && !userMap[email].display_name) {
          userMap[email].full_name = name;
          userMap[email].display_name = name;
        }
      };
      // Add current user's own name
      addName(user.email, user.display_name || user.full_name);
      // Add names from time entries
      loadedEntries.forEach(e => {
        addName(e.employee_email || e.created_by, e.employee_name);
      });
      // Add names from update requests
      const loadedRequests = requestsResult.status === "fulfilled" ? requestsResult.value : [];
      loadedRequests.forEach(r => {
        addName(r.employee_email, r.employee_name);
      });
      setAllUsers(Object.values(userMap));
    }
    
    if (requestsResult.status === "fulfilled") setUpdateRequests(requestsResult.value);
    else setUpdateRequests([]);

    setIsLoading(false);
  };

  const handleDeleteComplete = () => {
    setSelectedEmployee(null);
    loadData();
  };

  const handleUpdateUserRole = async (userId, data) => {
    await base44.entities.User.update(userId, data);
    loadData();
  };

  const getUserName = (email) => {
    const user = allUsers.find(u => u.email === email);
    // Use display_name if available, otherwise fall back to full_name, then email
    return user?.display_name || user?.full_name || email;
  };

  const getUserLocation = (email) => {
    const user = allUsers.find(u => u.email === email);
    return user?.work_location || "Unassigned";
  };

  const getUniqueLocations = () => {
    const locations = allUsers
      .map(u => u.work_location)
      .filter(loc => loc && loc.trim() !== "");
    return ["all", ...new Set(locations)].sort();
  };

  const getEmployeeStats = () => {
    const employeeData = {};

    allEntries.forEach(entry => {
      if (!entry.created_by) return;
      
      const ownerEmail = entry.employee_email || entry.created_by;

      const isInRange = (!dateRange.start || new Date(entry.check_in) >= dateRange.start) &&
                       (!dateRange.end || new Date(entry.check_in) <= dateRange.end);
      
      if (!isInRange) return;

      const employeeLocation = getUserLocation(ownerEmail);
      
      // Filter by location if not "all"
      if (locationFilter !== "all" && employeeLocation !== locationFilter) {
        return;
      }

      // Filter by search query
      if (searchQuery) {
        const query = searchQuery.toLowerCase();
        const matchesName = (getUserName(ownerEmail) || "").toLowerCase().includes(query);
        const matchesEmail = (ownerEmail || "").toLowerCase().includes(query);
        if (!matchesName && !matchesEmail) return;
      }

      if (!employeeData[ownerEmail]) {
        employeeData[ownerEmail] = {
          email: ownerEmail,
          name: getUserName(ownerEmail),
          location: employeeLocation,
          totalHours: 0,
          totalEntries: 0,
          overtimeCount: 0,
          entries: []
        };
      }

      if (entry.duration_hours) {
        employeeData[ownerEmail].totalHours += entry.duration_hours;
      }
      employeeData[ownerEmail].totalEntries += 1;
      employeeData[ownerEmail].entries.push(entry);
    });

    return Object.values(employeeData).sort((a, b) => b.totalHours - a.totalHours);
  };

  // Get filtered entries for a specific employee
  const getEmployeeFilteredEntries = (employeeEmail) => {
    return allEntries.filter(entry => {
      const ownerEmail = entry.employee_email || entry.created_by;
      if (ownerEmail !== employeeEmail) return false;
      if (!entry.check_in || !entry.check_out) return false;
      const d = new Date(entry.check_in);
      return (!dateRange.start || d >= dateRange.start) && (!dateRange.end || d <= dateRange.end);
    });
  };

  const getEmployeeSettings = (email) => {
    const user = allUsers.find(u => u.email === email);
    return {
      workweek_type: user?.workweek_type || user?.contract_type || "5_day_workweek",
      weekly_rest_day: user?.weekly_rest_day || user?.rest_day || "saturday",
    };
  };

  // Export a single selected employee's overtime Excel
  const exportSelectedEmployee = async () => {
    if (!selectedEmployee) {
      alert("Please select an employee first.");
      return;
    }
    const empEntries = getEmployeeFilteredEntries(selectedEmployee.email);
    if (empEntries.length === 0) {
      alert("No data to export for this employee in the selected period.");
      return;
    }
    const settings = getEmployeeSettings(selectedEmployee.email);
    const { rows, totals } = buildEmployeeOvertimeData(empEntries, dateRange, settings);
    const safeName = (selectedEmployee.name || selectedEmployee.email).replace(/[^a-zA-Z0-9\u0590-\u05FF]/g, "_");
    await generateAndDownloadEmployeeExcel(rows, totals, `${safeName}-overtime-${format(dateRange.start, "yyyy-MM-dd")}.xlsx`);
  };

  // Export ALL employees — each employee gets their own sheet
  const exportAllEmployees = async () => {
    const employeeStats = getEmployeeStats();
    if (employeeStats.length === 0) {
      alert("No data to export for the selected period.");
      return;
    }
    const employeeDataList = [];
    employeeStats.forEach(emp => {
      const empEntries = getEmployeeFilteredEntries(emp.email);
      if (empEntries.length === 0) return;
      const settings = getEmployeeSettings(emp.email);
      const { rows, totals } = buildEmployeeOvertimeData(empEntries, dateRange, settings);
      employeeDataList.push({ name: emp.name || emp.email, rows, totals });
    });
    await generateAndDownloadAllEmployeesExcel(employeeDataList, `all-employees-overtime-${format(dateRange.start, "yyyy-MM-dd")}.xlsx`);
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600 mx-auto mb-4"></div>
          <p className="text-slate-600">Loading dashboard...</p>
        </div>
      </div>
    );
  }

  if (!currentUser || currentUser.role !== 'admin') {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <Alert variant="destructive" className="max-w-md">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            Access Denied. Only administrators can view this page.
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  const employeeStats = getEmployeeStats();
  const totalHours = employeeStats.reduce((sum, emp) => sum + emp.totalHours, 0);
  const totalEmployees = employeeStats.length;

  // Calculate active sessions — only show entries from last 24 hours to filter out stale orphaned sessions
  const activeSessions = allEntries.filter(entry => {
    if (!entry.check_in || entry.check_out) return false;
    const hoursSinceCheckIn = differenceInHours(new Date(), new Date(entry.check_in));
    if (hoursSinceCheckIn > 24) return false;
    const employeeLocation = getUserLocation(entry.created_by);
    const matchesLocation = locationFilter === "all" || employeeLocation === locationFilter;
    return matchesLocation;
  });
  const activeSessionsCount = activeSessions.length;
  const uniqueLocations = getUniqueLocations();

  return (
    <div className="min-h-screen p-4 md:p-8 bg-gradient-to-br from-slate-50 via-white to-indigo-50/30">
      <div className="max-w-7xl mx-auto">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
          <div>
            <h1 className="text-4xl font-bold text-slate-900 tracking-tight mb-2">
              Admin Dashboard
            </h1>
            <p className="text-slate-500 text-lg">Manage employee timesheets and calculate hours</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <EmployeeSettingsDialog
              users={allUsers}
              onUpdate={loadData}
            />
            <UserManagement 
              users={allUsers} 
              currentUser={currentUser} 
              onUpdateUser={handleUpdateUserRole} 
            />
            <Button
              variant="outline"
              onClick={exportSelectedEmployee}
              className="gap-2"
              disabled={!selectedEmployee}
            >
              <Download className="w-4 h-4" />
              Export Employee
            </Button>
            <Button
              onClick={exportAllEmployees}
              className="bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 gap-2"
            >
              <Download className="w-4 h-4" />
              Export All
            </Button>
          </div>
        </div>

        <PendingRequests requests={updateRequests} onUpdate={loadData} allEntries={allEntries} />

        {/* Adjusted grid to accommodate 4 cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <Card className="border-0 shadow-lg bg-white/80 backdrop-blur-sm">
            <CardHeader className="p-6">
              <div className="flex justify-between items-start">
                <div>
                  <p className="text-sm font-medium text-slate-500 mb-2">Total Employees</p>
                  <CardTitle className="text-4xl font-bold text-slate-900">
                    {totalEmployees}
                  </CardTitle>
                </div>
                <div className="p-3 rounded-xl bg-gradient-to-br from-blue-500 to-cyan-500 shadow-lg">
                  <Users className="w-6 h-6 text-white" />
                </div>
              </div>
            </CardHeader>
          </Card>

          <Card className="border-0 shadow-lg bg-white/80 backdrop-blur-sm">
            <CardHeader className="p-6">
              <div className="flex justify-between items-start">
                <div>
                  <p className="text-sm font-medium text-slate-500 mb-2">Total Hours</p>
                  <CardTitle className="text-4xl font-bold text-slate-900">
                    {totalHours.toFixed(1)}h
                  </CardTitle>
                </div>
                <div className="p-3 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-500 shadow-lg">
                  <Clock className="w-6 h-6 text-white" />
                </div>
              </div>
            </CardHeader>
          </Card>

          <Card className="border-0 shadow-lg bg-white/80 backdrop-blur-sm">
            <CardHeader className="p-6">
              <div className="flex justify-between items-start">
                <div>
                  <p className="text-sm font-medium text-slate-500 mb-2">Avg Hours/Employee</p>
                  <CardTitle className="text-4xl font-bold text-slate-900">
                    {totalEmployees > 0 ? (totalHours / totalEmployees).toFixed(1) : 0}h
                  </CardTitle>
                </div>
                <div className="p-3 rounded-xl bg-gradient-to-br from-purple-500 to-pink-500 shadow-lg">
                  <DollarSign className="w-6 h-6 text-white" />
                </div>
              </div>
            </CardHeader>
          </Card>

          {/* New Card: Active Sessions */}
          <Card className="border-0 shadow-lg bg-white/80 backdrop-blur-sm">
            <CardHeader className="p-6">
              <div className="flex justify-between items-start">
                <div>
                  <p className="text-sm font-medium text-slate-500 mb-2">Active Sessions</p>
                  <CardTitle className="text-4xl font-bold text-slate-900">
                    {activeSessionsCount}
                  </CardTitle>
                </div>
                <div className="p-3 rounded-xl bg-gradient-to-br from-green-500 to-teal-500 shadow-lg">
                  <MapPin className="w-6 h-6 text-white" />
                </div>
              </div>
            </CardHeader>
          </Card>
        </div>

        {/* Detailed list of active sessions */}
        {activeSessionsCount > 0 && (
          <Card className="border-0 shadow-lg bg-white/80 backdrop-blur-sm mb-8">
            <CardHeader className="p-6 border-b">
              <CardTitle className="text-2xl font-bold text-slate-900 flex items-center gap-2">
                <MapPin className="w-5 h-5 text-green-600" />
                Currently Active Employees ({activeSessionsCount})
              </CardTitle>
            </CardHeader>
            <CardContent className="p-6 max-h-60 overflow-y-auto">
              <ul className="space-y-3">
                {activeSessions.map(session => (
                  <li key={session.id} className="flex justify-between items-center text-slate-700">
                    <div>
                      <span className="font-medium">{getUserName(session.created_by)}</span>
                      <span className="text-sm text-slate-500 ml-2">({getUserLocation(session.created_by)})</span>
                    </div>
                    <span className="text-sm text-slate-500">{format(new Date(session.check_in), 'MMM dd, HH:mm')}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        )}

        <div className="flex flex-col md:flex-row gap-4 mb-6">
          <div className="flex-1">
            <DateRangeFilter dateRange={dateRange} setDateRange={setDateRange} />
          </div>
          <div className="flex-1">
            <Card className="border-0 shadow-lg bg-white/80 backdrop-blur-sm h-full">
              <CardContent className="p-6 flex items-center h-full">
                <div className="relative w-full">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <Input
                    placeholder="Search employee by name or email..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-9 bg-slate-50 border-slate-200"
                  />
                </div>
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Location Filter */}
        {uniqueLocations.length > 1 && (
          <Card className="border-0 shadow-lg bg-white/80 backdrop-blur-sm mb-6">
            <CardContent className="p-6">
              <div className="flex flex-wrap items-center gap-4">
                <div className="flex items-center gap-2">
                  <MapPin className="w-5 h-5 text-slate-500" />
                  <span className="font-semibold text-slate-700">Filter by Location:</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {uniqueLocations.map((location) => (
                    <Button
                      key={location}
                      variant={locationFilter === location ? "default" : "outline"}
                      size="sm"
                      onClick={() => setLocationFilter(location)}
                      className={
                        locationFilter === location
                          ? "bg-gradient-to-r from-indigo-600 to-purple-600 text-white hover:bg-indigo-700 hover:to-purple-700"
                          : ""
                      }
                    >
                      {location === "all" ? "All Locations" : location}
                    </Button>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        <div>
          <EmployeeList 
            employees={employeeStats}
            onSelectEmployee={setSelectedEmployee}
            selectedEmployee={selectedEmployee}
          />
        </div>

        <Dialog open={!!selectedEmployee} onOpenChange={(open) => { if (!open) setSelectedEmployee(null); }}>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            {selectedEmployee && (
              <>
                <DialogTitle className="sr-only">{selectedEmployee.name} Hours Summary</DialogTitle>
                <EmployeeDetails 
                  employee={selectedEmployee}
                  dateRange={dateRange}
                  onDeleteComplete={handleDeleteComplete}
                  employeeSettings={getEmployeeSettings(selectedEmployee.email)}
                />
              </>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}