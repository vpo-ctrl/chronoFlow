import React, { useState, useEffect, useCallback } from "react";
import { base44 } from "@/api/base44Client";
import { startOfDay, startOfWeek, startOfMonth, differenceInSeconds, format } from "date-fns";
import { useToast } from "@/components/ui/use-toast";

import ActiveSession from "../components/timesheet/ActiveSession";
import CheckInButton from "../components/timesheet/CheckInButton";
import StatsCards from "../components/timesheet/StatsCards";
import EntryList from "../components/timesheet/EntryList";

export default function TimesheetPage() {
  const [entries, setEntries] = useState([]);
  const [activeEntry, setActiveEntry] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [user, setUser] = useState(null);
  const [elapsedTime, setElapsedTime] = useState(0);
  const [locationError, setLocationError] = useState(null);
  const { toast } = useToast();

  const loadUser = async () => {
    try {
      const currentUser = await base44.auth.me();
      setUser(currentUser);
    } catch (error) {
      console.error("Error loading user:", error);
    }
  };

  const loadEntries = useCallback(async () => {
    if (!user) return;
    
    const [ownEntries, assignedEntries] = await Promise.all([
      base44.entities.TimeEntry.filter({ created_by: user.email }, "-check_in", 100),
      base44.entities.TimeEntry.filter({ employee_email: user.email }, "-check_in", 100),
    ]);
    
    // Merge and deduplicate
    const merged = [...ownEntries, ...assignedEntries];
    const unique = Array.from(new Map(merged.map(e => [e.id, e])).values());
    unique.sort((a, b) => new Date(b.check_in) - new Date(a.check_in));
    
    setEntries(unique);

    const active = unique.find((entry) => !entry.check_out);
    setActiveEntry(active || null);
    if (active) {
      const seconds = differenceInSeconds(new Date(), new Date(active.check_in));
      setElapsedTime(seconds);
    }
  }, [user, setEntries, setActiveEntry, setElapsedTime]);

  useEffect(() => {
    loadUser();
  }, []);

  useEffect(() => {
    if (user) {
      loadEntries();
    }
  }, [user, loadEntries]);

  useEffect(() => {
    if (activeEntry) {
      const interval = setInterval(() => {
        const seconds = differenceInSeconds(new Date(), new Date(activeEntry.check_in));
        setElapsedTime(seconds);
      }, 1000);
      return () => clearInterval(interval);
    }
  }, [activeEntry]);

  const getLocation = () => {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) {
        reject(new Error('Geolocation is not supported by your browser'));
        return;
      }

      navigator.geolocation.getCurrentPosition(
        (position) => {
          resolve({
            latitude: position.coords.latitude,
            longitude: position.coords.longitude
          });
        },
        (error) => {
          reject(error);
        },
        {
          enableHighAccuracy: true,
          timeout: 10000,
          maximumAge: 0
        }
      );
    });
  };

  const handleCheckIn = async () => {
    setIsLoading(true);
    setLocationError(null);
    
    try {
      // Guard: never allow a second check-in while a session is already open.
      const [ownOpen, assignedOpen] = await Promise.all([
        base44.entities.TimeEntry.filter({ created_by: user.email, check_out: { $exists: false } }),
        base44.entities.TimeEntry.filter({ employee_email: user.email, check_out: { $exists: false } }),
      ]);
      const existingOpen = [...ownOpen, ...assignedOpen].find((entry) => !entry.check_out);

      if (existingOpen) {
        setActiveEntry(existingOpen);
        setElapsedTime(differenceInSeconds(new Date(), new Date(existingOpen.check_in)));
        toast({
          title: "You're already checked in",
          description: "You have an active session. Please check out before starting a new one.",
          variant: "destructive",
        });
        setIsLoading(false);
        return;
      }

      let locationData = {};
      
      try {
        const location = await getLocation();
        locationData = {
          check_in_latitude: location.latitude,
          check_in_longitude: location.longitude
        };
      } catch (locationErr) {
        console.warn("Could not get location:", locationErr);
        setLocationError("Location access denied. Check-in saved without location.");
      }

      const newEntry = await base44.entities.TimeEntry.create({
        check_in: new Date().toISOString(),
        employee_name: user?.display_name || user?.full_name || "",
        ...locationData
      });
      
      setActiveEntry(newEntry);
      setElapsedTime(0);
      await loadEntries();
    } catch (error) {
      console.error("Error checking in:", error);
    }
    setIsLoading(false);
  };

  const handleCheckOut = async () => {
    if (!activeEntry) return;

    setIsLoading(true);
    try {
      const checkOutTime = new Date();
      const checkInTime = new Date(activeEntry.check_in);

      if (format(checkInTime, "yyyy-MM-dd") !== format(checkOutTime, "yyyy-MM-dd")) {
        toast({
          title: "Shift spans past midnight",
          description: "Your check-out is on a different day than your check-in. Please submit a time correction so your hours are recorded on the right day.",
          variant: "destructive",
        });
      }

      const durationHours = differenceInSeconds(checkOutTime, checkInTime) / 3600;

      await base44.entities.TimeEntry.update(activeEntry.id, {
        check_out: checkOutTime.toISOString(),
        duration_hours: durationHours,
      });

      setActiveEntry(null);
      setElapsedTime(0);
      await loadEntries();
    } catch (error) {
      console.error("Error checking out:", error);
    }
    setIsLoading(false);
  };

  const calculateStats = () => {
    const now = new Date();
    const todayStart = startOfDay(now);
    const weekStart = startOfWeek(now);
    const monthStart = startOfMonth(now);

    const todayHours = entries
      .filter((entry) => new Date(entry.check_in) >= todayStart)
      .reduce((sum, entry) => {
        if (entry.duration_hours) {
          return sum + entry.duration_hours;
        } else if (!entry.check_out) {
          return sum + differenceInSeconds(now, new Date(entry.check_in)) / 3600;
        }
        return sum;
      }, 0);

    const weekHours = entries
      .filter((entry) => new Date(entry.check_in) >= weekStart)
      .reduce((sum, entry) => sum + (entry.duration_hours || 0), 0);

    const monthHours = entries
      .filter((entry) => new Date(entry.check_in) >= monthStart)
      .reduce((sum, entry) => sum + (entry.duration_hours || 0), 0);

    return { todayHours, weekHours, monthHours };
  };

  const stats = calculateStats();
  const completedEntries = entries.filter(entry => entry.check_out);

  return (
    <div className="min-h-screen p-4 md:p-8">
      <div className="max-w-6xl mx-auto">
        <div className="mb-8">
          <h1 className="text-4xl font-bold text-slate-900 tracking-tight mb-2">
            {user ? `Welcome, ${user.display_name || user.full_name?.split(' ')[0] || 'User'}` : 'My Timesheet'}
          </h1>
          <p className="text-slate-500 text-lg">Track your work hours and manage your time</p>
        </div>

        {locationError && (
          <div className="mb-4 p-4 bg-yellow-50 border border-yellow-200 rounded-lg text-yellow-800 text-sm">
            {locationError}
          </div>
        )}

        {activeEntry ? (
          <ActiveSession
            activeEntry={activeEntry}
            onCheckOut={handleCheckOut}
            elapsedTime={elapsedTime}
          />
        ) : (
          <CheckInButton onCheckIn={handleCheckIn} isLoading={isLoading} />
        )}

        <StatsCards
          todayHours={stats.todayHours}
          weekHours={stats.weekHours}
          monthHours={stats.monthHours}
        />

        {completedEntries.length > 0 && <EntryList entries={completedEntries} />}
      </div>
    </div>
  );
}