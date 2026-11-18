import React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar as CalendarIcon } from "lucide-react";
import { format, startOfWeek, endOfWeek, startOfMonth, endOfMonth, subMonths } from "date-fns";

export default function DateRangeFilter({ dateRange, setDateRange }) {
  const presets = [
    {
      label: "This Week",
      range: { start: startOfWeek(new Date()), end: endOfWeek(new Date()) }
    },
    {
      label: "This Month",
      range: { start: startOfMonth(new Date()), end: endOfMonth(new Date()) }
    },
    {
      label: "Last Month",
      range: { 
        start: startOfMonth(subMonths(new Date(), 1)), 
        end: endOfMonth(subMonths(new Date(), 1))
      }
    }
  ];

  return (
    <Card className="border-0 shadow-lg bg-white/80 backdrop-blur-sm mb-6">
      <CardContent className="p-6">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2">
            <CalendarIcon className="w-5 h-5 text-slate-500" />
            <span className="font-semibold text-slate-700">Period:</span>
          </div>
          
          <div className="flex flex-wrap gap-2">
            {presets.map((preset) => (
              <Button
                key={preset.label}
                variant={
                  dateRange.start.getTime() === preset.range.start.getTime() &&
                  dateRange.end.getTime() === preset.range.end.getTime()
                    ? "default"
                    : "outline"
                }
                size="sm"
                onClick={() => setDateRange(preset.range)}
                className={
                  dateRange.start.getTime() === preset.range.start.getTime() &&
                  dateRange.end.getTime() === preset.range.end.getTime()
                    ? "bg-gradient-to-r from-indigo-600 to-purple-600"
                    : ""
                }
              >
                {preset.label}
              </Button>
            ))}
          </div>

          <div className="flex items-center gap-2 ml-auto">
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline" size="sm">
                  <CalendarIcon className="w-4 h-4 mr-2" />
                  {format(dateRange.start, "MMM d")} - {format(dateRange.end, "MMM d, yyyy")}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="end">
                <div className="p-4">
                  <div className="mb-4">
                    <label className="text-sm font-medium mb-2 block">Start Date</label>
                    <Calendar
                      mode="single"
                      selected={dateRange.start}
                      onSelect={(date) => setDateRange({ ...dateRange, start: date })}
                    />
                  </div>
                  <div>
                    <label className="text-sm font-medium mb-2 block">End Date</label>
                    <Calendar
                      mode="single"
                      selected={dateRange.end}
                      onSelect={(date) => {
                        if (date) {
                          const endOfDay = new Date(date);
                          endOfDay.setHours(23, 59, 59, 999);
                          setDateRange({ ...dateRange, end: endOfDay });
                        }
                      }}
                    />
                  </div>
                </div>
              </PopoverContent>
            </Popover>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}