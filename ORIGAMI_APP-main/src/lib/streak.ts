import { storage } from './storage';

export function readActivityDates(): string[] {
  const saved = storage.getItem<unknown>('oristep:activityDates', []);
  return Array.isArray(saved)
    ? saved.filter((date): date is string => typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date))
    : [];
}

export function calculateStreak(activityDates: string[]) {
  const sortedDates = Array.from(new Set(activityDates)).sort((a, b) => b.localeCompare(a));
  
  if (sortedDates.length === 0) {
    return { currentStreak: 0, bestStreak: 0, foldedToday: false };
  }

  const today = new Date();
  const getLocalDateString = (d: Date) => {
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const todayStr = getLocalDateString(today);
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayStr = getLocalDateString(yesterday);

  const foldedToday = sortedDates.includes(todayStr);

  let maxStreak = 0;
  let tempStreak = 0;
  let prevDate: Date | null = null;

  const ascDates = [...sortedDates].reverse();

  for (let i = 0; i < ascDates.length; i++) {
    const dStr = ascDates[i];
    const [y, m, d] = dStr.split('-').map(Number);
    const currDate = new Date(y, m - 1, d);

    if (!prevDate) {
      tempStreak = 1;
    } else {
      const diffTime = currDate.getTime() - prevDate.getTime();
      const diffDays = Math.round(diffTime / (1000 * 3600 * 24));
      
      if (diffDays === 1) {
        tempStreak++;
      } else if (diffDays > 1) {
        tempStreak = 1;
      }
    }
    
    if (tempStreak > maxStreak) {
      maxStreak = tempStreak;
    }
    prevDate = currDate;
  }

  let currentStreak = 0;
  let expectedNext = todayStr;
  
  if (!foldedToday) {
    if (sortedDates.includes(yesterdayStr)) {
      expectedNext = yesterdayStr;
    } else {
      expectedNext = ''; 
    }
  }

  if (expectedNext) {
     for (const dStr of sortedDates) {
       if (dStr === expectedNext) {
         currentStreak++;
         const [y, m, d] = expectedNext.split('-').map(Number);
         const prev = new Date(y, m - 1, d);
         prev.setDate(prev.getDate() - 1);
         expectedNext = getLocalDateString(prev);
       } else if (dStr < expectedNext) {
         break;
       }
     }
  }

  return {
    currentStreak,
    bestStreak: Math.max(maxStreak, currentStreak),
    foldedToday
  };
}

export function getHeatmapData(activityDates: string[], daysCount: number = 70) {
  const dates = new Set(activityDates);
  const heatmap = [];
  
  const today = new Date();
  
  for (let i = daysCount - 1; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    const dateStr = `${year}-${month}-${day}`;
    
    heatmap.push({
      date: dateStr,
      active: dates.has(dateStr),
      dayOfWeek: d.getDay(),
      dayNumber: d.getDate(),
      month: d.toLocaleString('default', { month: 'short' })
    });
  }
  
  return heatmap;
}
