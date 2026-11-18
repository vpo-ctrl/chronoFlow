import React from "react";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { Clock, Calendar, TrendingUp } from "lucide-react";

export default function StatsCards({ todayHours, weekHours, monthHours }) {
  const stats = [
    {
      title: "Today",
      value: `${todayHours.toFixed(1)}h`,
      icon: Clock,
      color: "from-blue-500 to-cyan-500",
      bg: "bg-blue-50",
    },
    {
      title: "This Week",
      value: `${weekHours.toFixed(1)}h`,
      icon: Calendar,
      color: "from-indigo-500 to-purple-500",
      bg: "bg-indigo-50",
    },
    {
      title: "This Month",
      value: `${monthHours.toFixed(1)}h`,
      icon: TrendingUp,
      color: "from-purple-500 to-pink-500",
      bg: "bg-purple-50",
    },
  ];

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
      {stats.map((stat, index) => (
        <Card key={index} className="border-0 shadow-lg hover:shadow-xl transition-all duration-300 bg-white/80 backdrop-blur-sm overflow-hidden group">
          <div className={`absolute top-0 right-0 w-32 h-32 bg-gradient-to-br ${stat.color} opacity-5 rounded-full transform translate-x-16 -translate-y-16 group-hover:scale-150 transition-transform duration-500`} />
          <CardHeader className="p-6">
            <div className="flex justify-between items-start">
              <div>
                <p className="text-sm font-medium text-slate-500 mb-2">{stat.title}</p>
                <CardTitle className="text-4xl font-bold text-slate-900 tracking-tight">
                  {stat.value}
                </CardTitle>
              </div>
              <div className={`p-3 rounded-xl bg-gradient-to-br ${stat.color} shadow-lg`}>
                <stat.icon className="w-6 h-6 text-white" />
              </div>
            </div>
          </CardHeader>
        </Card>
      ))}
    </div>
  );
}