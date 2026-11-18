import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Users, Clock, ChevronRight, AlertCircle } from "lucide-react";
import { motion } from "framer-motion";

export default function EmployeeList({ employees, onSelectEmployee, selectedEmployee }) {
  return (
    <Card className="border-0 shadow-xl bg-white/80 backdrop-blur-sm">
      <CardHeader className="border-b border-slate-100 pb-4">
        <CardTitle className="flex items-center gap-2 text-xl">
          <Users className="w-5 h-5 text-indigo-600" />
          Employee Hours Summary
        </CardTitle>
      </CardHeader>
      <CardContent className="p-6">
        <div className="space-y-3">
          {employees.length === 0 ? (
            <div className="text-center py-8 text-slate-500">
              No employee data for selected period
            </div>
          ) : (
            employees.map((employee, index) => (
              <motion.div
                key={employee.email}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.05 }}
                onClick={() => onSelectEmployee(employee)}
                className={`p-4 rounded-xl border cursor-pointer transition-all duration-200 ${
                  selectedEmployee?.email === employee.email
                    ? 'border-indigo-500 bg-indigo-50 shadow-md'
                    : 'border-slate-200 bg-slate-50/50 hover:bg-slate-50 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3 flex-1 min-w-0">
                    <div className="w-10 h-10 bg-gradient-to-br from-indigo-500 to-purple-500 rounded-xl flex items-center justify-center shadow-sm flex-shrink-0">
                      <span className="text-white font-bold text-sm">
                        {employee.name[0].toUpperCase()}
                      </span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-slate-900 truncate">
                        {employee.name}
                      </p>
                      <div className="flex items-center gap-2">
                        <p className="text-sm text-slate-500 truncate">
                          {employee.email}
                        </p>
                        {employee.location && (
                          <>
                            <span className="text-slate-300">•</span>
                            <Badge variant="outline" className="text-xs">
                                {employee.location}
                              </Badge>
                            </>
                            )}
                            </div>
                            </div>
                            </div>
                            <div className="flex items-center gap-3">
                    <div className="text-right">
                      <Badge
                        variant="secondary"
                        className="bg-gradient-to-r from-indigo-100 to-purple-100 text-indigo-700 border-0 font-bold text-base px-3 py-1"
                      >
                        <Clock className="w-3 h-3 mr-1" />
                        {employee.totalHours.toFixed(1)}h
                      </Badge>
                      <p className="text-xs text-slate-500 mt-1">
                        {employee.totalEntries} sessions
                      </p>
                    </div>
                    <ChevronRight className="w-5 h-5 text-slate-400" />
                  </div>
                </div>
              </motion.div>
            ))
          )}
        </div>
      </CardContent>
    </Card>
  );
}