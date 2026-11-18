import React from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { format, differenceInMinutes } from "date-fns";
import { Clock, Calendar, AlertCircle } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

export default function EntryList({ entries }) {
  const groupedEntries = entries.reduce((groups, entry) => {
    const date = format(new Date(entry.check_in), "yyyy-MM-dd");
    if (!groups[date]) {
      groups[date] = [];
    }
    groups[date].push(entry);
    return groups;
  }, {});

  return (
    <Card className="border-0 shadow-xl bg-white/80 backdrop-blur-sm">
      <CardHeader className="border-b border-slate-100 pb-4">
        <CardTitle className="flex items-center gap-2 text-xl">
          <Clock className="w-5 h-5 text-indigo-600" />
          Time Entry History
        </CardTitle>
      </CardHeader>
      <CardContent className="p-6">
        <div className="space-y-6">
          <AnimatePresence>
            {Object.entries(groupedEntries)
              .sort(([dateA], [dateB]) => dateB.localeCompare(dateA))
              .map(([date, dayEntries]) => (
                <motion.div
                  key={date}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -20 }}
                >
                  <div className="flex items-center gap-2 mb-3">
                    <Calendar className="w-4 h-4 text-slate-400" />
                    <h3 className="font-semibold text-slate-700">
                      {format(new Date(date), "EEEE, MMMM d")}
                    </h3>
                  </div>
                  <div className="space-y-3">
                    {dayEntries.map((entry) => (
                      <div
                        key={entry.id}
                        className="p-4 rounded-xl border transition-colors duration-200 border-slate-200 bg-slate-50/50 hover:bg-slate-50"
                        >
                        <div className="flex justify-between items-start">
                          <div>
                            <div className="flex items-center gap-3 mb-2">
                              <span className="text-sm font-semibold text-slate-900">
                                {format(new Date(entry.check_in), "HH:mm")}
                              </span>
                              <span className="text-slate-400">→</span>
                              <span className="text-sm font-semibold text-slate-900">
                                {entry.check_out
                                  ? format(new Date(entry.check_out), "HH:mm")
                                  : "Active"}
                              </span>
                            </div>
                            {entry.notes && (
                              <p className="text-sm text-slate-600 mt-1">{entry.notes}</p>
                            )}
                          </div>
                          <Badge
                            variant="secondary"
                            className="bg-gradient-to-r from-indigo-100 to-purple-100 text-indigo-700 border-0 font-semibold"
                          >
                            {entry.duration_hours
                              ? `${entry.duration_hours.toFixed(1)}h`
                              : `${Math.floor(differenceInMinutes(new Date(), new Date(entry.check_in)) / 60)}h ${differenceInMinutes(new Date(), new Date(entry.check_in)) % 60}m`}
                          </Badge>
                        </div>
                      </div>
                    ))}
                  </div>
                </motion.div>
              ))}
          </AnimatePresence>
        </div>
      </CardContent>
    </Card>
  );
}