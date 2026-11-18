import React from "react";
import { motion } from "framer-motion";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { StopCircle, Play, MapPin } from "lucide-react";
import { format } from "date-fns";

export default function ActiveSession({ activeEntry, onCheckOut, elapsedTime }) {
  if (!activeEntry) {
    return null;
  }

  const hours = Math.floor(elapsedTime / 3600);
  const minutes = Math.floor((elapsedTime % 3600) / 60);
  const seconds = elapsedTime % 60;

  return (
    <motion.div
      initial={{ opacity: 0, y: -20 }}
      animate={{ opacity: 1, y: 0 }}
      className="mb-8"
    >
      <Card className="relative overflow-hidden border-0 shadow-xl bg-gradient-to-br from-indigo-600 via-purple-600 to-indigo-700">
        <div className="absolute top-0 right-0 w-64 h-64 bg-white/5 rounded-full -translate-y-32 translate-x-32" />
        <div className="absolute bottom-0 left-0 w-48 h-48 bg-white/5 rounded-full translate-y-24 -translate-x-24" />
        
        <div className="relative p-8">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center backdrop-blur-sm">
                <Play className="w-6 h-6 text-white" />
              </div>
              <div>
                <h3 className="text-white font-bold text-xl">Active Session</h3>
                <p className="text-indigo-100 text-sm">Started at {format(new Date(activeEntry.check_in), "HH:mm")}</p>
              </div>
            </div>
            {activeEntry.check_in_latitude && activeEntry.check_in_longitude && (
              <a
                href={`https://www.google.com/maps?q=${activeEntry.check_in_latitude},${activeEntry.check_in_longitude}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 text-white/90 hover:text-white text-sm bg-white/10 px-3 py-2 rounded-lg hover:bg-white/20 transition-all"
              >
                <MapPin className="w-4 h-4" />
                Location
              </a>
            )}
          </div>

          <div className="flex items-center justify-center mb-8">
            <div className="text-center">
              <div className="flex items-baseline gap-2 justify-center">
                <span className="text-7xl font-bold text-white tracking-tight">
                  {String(hours).padStart(2, '0')}
                </span>
                <span className="text-4xl text-white/60">:</span>
                <span className="text-7xl font-bold text-white tracking-tight">
                  {String(minutes).padStart(2, '0')}
                </span>
                <span className="text-4xl text-white/60">:</span>
                <span className="text-7xl font-bold text-white tracking-tight">
                  {String(seconds).padStart(2, '0')}
                </span>
              </div>
              <p className="text-indigo-200 mt-3 font-medium">hours elapsed</p>
            </div>
          </div>

          <Button
            onClick={onCheckOut}
            size="lg"
            className="w-full bg-white text-indigo-600 hover:bg-indigo-50 font-bold text-lg py-6 shadow-xl shadow-black/10"
          >
            <StopCircle className="w-5 h-5 mr-2" />
            Check Out
          </Button>
        </div>
      </Card>
    </motion.div>
  );
}