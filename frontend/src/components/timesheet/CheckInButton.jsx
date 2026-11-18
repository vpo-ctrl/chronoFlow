import React from "react";
import { motion } from "framer-motion";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Play, Clock } from "lucide-react";
import { format } from "date-fns";

export default function CheckInButton({ onCheckIn, isLoading }) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className="mb-8"
    >
      <Card className="border-2 border-dashed border-slate-200 bg-white/50 backdrop-blur-sm hover:border-indigo-300 hover:bg-white/80 transition-all duration-300">
        <div className="p-8 text-center">
          <div className="w-20 h-20 mx-auto mb-6 bg-gradient-to-br from-slate-100 to-slate-200 rounded-2xl flex items-center justify-center">
            <Clock className="w-10 h-10 text-slate-400" />
          </div>
          <h3 className="text-xl font-bold text-slate-900 mb-2">Ready to Start Working?</h3>
          <p className="text-slate-500 mb-6">
            {format(new Date(), "EEEE, MMMM d, yyyy")}
          </p>
          <Button
            onClick={onCheckIn}
            disabled={isLoading}
            size="lg"
            className="bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white font-bold text-lg px-8 py-6 shadow-xl shadow-indigo-500/20"
          >
            <Play className="w-5 h-5 mr-2" />
            {isLoading ? "Checking In..." : "Check In"}
          </Button>
        </div>
      </Card>
    </motion.div>
  );
}