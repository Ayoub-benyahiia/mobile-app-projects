import React, { useEffect, useState } from 'react';
import { getHeatmapData } from '../lib/streak';
import { storage } from '../lib/storage';
import { cn } from '../lib/utils';

export function ActivityHeatmap() {
  const [heatmap, setHeatmap] = useState(() => {
    const dates = storage.getItem<string[]>('oristep:activityDates', []);
    return getHeatmapData(dates, 70);
  });

  useEffect(() => {
    const handleActivity = () => {
      const dates = storage.getItem<string[]>('oristep:activityDates', []);
      setHeatmap(getHeatmapData(dates, 70));
    };

    window.addEventListener('oristep-activity', handleActivity);
    return () => window.removeEventListener('oristep-activity', handleActivity);
  }, []);

  const weeks: any[][] = [];
  let currentWeek: any[] = [];
  
  if (!heatmap || heatmap.length === 0) {
    return <div className="w-full py-2" />;
  }

  const firstDay = heatmap[0].dayOfWeek;
  for (let i = 0; i < firstDay; i++) {
    currentWeek.push(null);
  }

  heatmap.forEach(day => {
    currentWeek.push(day);
    if (currentWeek.length === 7) {
      weeks.push(currentWeek);
      currentWeek = [];
    }
  });
  
  if (currentWeek.length > 0) {
    while (currentWeek.length < 7) currentWeek.push(null);
    weeks.push(currentWeek);
  }

  return (
    <div className="w-full overflow-x-auto scrollbar-hide py-2">
      <div className="flex gap-1.5 min-w-max">
        {weeks.map((week, wIdx) => (
          <div key={wIdx} className="flex flex-col gap-1.5">
            {week.map((day, dIdx) => {
              if (!day) return <div key={`empty-${wIdx}-${dIdx}`} className="w-3.5 h-3.5" />;
              return (
                <div 
                  key={day.date}
                  title={`${day.date}${day.active ? ' (Folded)' : ''}`}
                  className={cn(
                    "w-3.5 h-3.5 rounded-[3px] transition-colors duration-300",
                    day.active 
                      ? "bg-accent shadow-[0_0_4px_theme(colors.accent/40%)]" 
                      : "bg-paper-light border border-crease-light/50"
                  )}
                />
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
