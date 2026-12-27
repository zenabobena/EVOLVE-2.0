
import React, { useState, useEffect, useRef } from 'react';
import { ScheduleEntry, Atom, AtomCategory } from '../types';

interface ScheduleViewProps {
  entries: ScheduleEntry[];
  atoms: Atom[];
  fastingStart: string; // HH:mm
  fastingEnd: string; // HH:mm
  setFastingWindow: (start: string, end: string) => void;
  toggleEntry: (id: string) => void;
  showFasting: boolean;
  addAtom: (atom: Atom) => void;
  scheduleAtom: (atomId: string, time: string, date?: string) => void;
}

const ScheduleView: React.FC<ScheduleViewProps> = ({
  entries,
  atoms,
  fastingStart,
  fastingEnd,
  setFastingWindow,
  toggleEntry,
  showFasting,
  addAtom,
  scheduleAtom
}) => {
  const hours = Array.from({ length: 24 }, (_, i) => i);
  const [editingFasting, setEditingFasting] = useState(false);
  
  // Manual Entry State
  const [isAddingEvent, setIsAddingEvent] = useState(false);
  const [newEventName, setNewEventName] = useState('');
  const [newEventTime, setNewEventTime] = useState('');
  const [newEventCategory, setNewEventCategory] = useState<AtomCategory>(AtomCategory.Task);

  // Refs for scrolling
  const currentHourRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Scroll to current hour on mount for better mobile UX
    if (currentHourRef.current) {
        setTimeout(() => {
             currentHourRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, 100);
    }
  }, []);

  const isFasting = (hour: number) => {
    if (!showFasting) return false;
    
    // Parse hours from time strings (e.g., "20:30" -> 20)
    const startHour = parseInt(fastingStart.split(':')[0], 10);
    const endHour = parseInt(fastingEnd.split(':')[0], 10);

    if (startHour > endHour) {
      // Wraps around midnight (e.g., 20:00 to 08:00)
      return hour >= startHour || hour < endHour;
    }
    // Same day (e.g., 08:00 to 16:00, though unusual for fasting)
    return hour >= startHour && hour < endHour;
  };

  const getEntriesForHour = (hour: number) => {
    return entries.filter(e => {
      const entryHour = parseInt(e.time.split(':')[0]);
      return entryHour === hour;
    });
  };

  const getAtom = (id: string) => atoms.find(a => a.id === id);

  const handleManualEntry = () => {
    if (!newEventName || !newEventTime) return;

    // Create a hidden atom for this specific one-off event
    const hiddenAtom: Atom = {
      id: Date.now().toString(),
      name: newEventName,
      category: newEventCategory,
      isHidden: true, // Marker to exclude from library
    };

    addAtom(hiddenAtom);
    scheduleAtom(hiddenAtom.id, newEventTime);
    
    // Reset
    setIsAddingEvent(false);
    setNewEventName('');
    setNewEventTime('');
    setNewEventCategory(AtomCategory.Task);
  };

  const currentHour = new Date().getHours();

  return (
    <div className="h-full flex flex-col overflow-hidden bg-zinc-50 relative">
      {/* Optimized Header */}
      <header className="px-4 py-3 md:px-6 md:py-4 border-b border-zinc-200 flex justify-between items-center bg-white/90 backdrop-blur-md sticky top-0 z-30 shrink-0 shadow-sm md:shadow-none h-14 md:h-auto">
        <h2 className="text-xl md:text-2xl font-bold text-zinc-900">Schedule</h2>
        
        {/* Fasting Toggle - simplified */}
        {showFasting && (
            <button
              onClick={() => setEditingFasting(!editingFasting)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors border ${
                editingFasting 
                  ? 'bg-zinc-900 text-white border-zinc-900' 
                  : 'bg-white text-zinc-600 border-zinc-200 hover:bg-zinc-50'
              }`}
            >
              {editingFasting ? 'Done' : 'Fasting Window'}
            </button>
        )}
      </header>
      
      {/* Legend & Editors - same logic, kept concise */}
      {showFasting && !editingFasting && (
        <div className="px-4 py-2 bg-white/50 border-b border-zinc-200 flex items-center justify-end gap-4 text-[10px] font-medium text-zinc-500 shrink-0 backdrop-blur-sm z-20">
           <div className="flex items-center gap-1.5">
             <div className="w-2 h-2 bg-red-400 rounded-full opacity-50"></div>
             <span>FASTING</span>
           </div>
           <div className="flex items-center gap-1.5">
             <div className="w-2 h-2 bg-green-400 rounded-full opacity-50"></div>
             <span>FEASTING</span>
           </div>
        </div>
      )}

      {showFasting && editingFasting && (
        <div className="p-4 bg-white border-b border-zinc-200 flex flex-wrap gap-4 items-center justify-center animate-in slide-in-from-top-4 shadow-md shrink-0 z-20 relative">
          <div className="flex flex-col items-center">
            <label className="text-[10px] text-red-500 mb-1 font-bold uppercase tracking-wider">Start Fast</label>
            <input 
              type="time" 
              value={fastingStart} 
              onChange={(e) => setFastingWindow(e.target.value, fastingEnd)}
              className="bg-zinc-50 border border-zinc-200 rounded-lg p-2 text-zinc-900 text-center font-mono w-24 focus:border-zinc-900 focus:outline-none text-sm"
            />
          </div>
          <span className="text-zinc-300 mt-4">→</span>
          <div className="flex flex-col items-center">
            <label className="text-[10px] text-green-600 mb-1 font-bold uppercase tracking-wider">Start Feast</label>
            <input 
              type="time" 
              value={fastingEnd} 
              onChange={(e) => setFastingWindow(fastingStart, e.target.value)}
              className="bg-zinc-50 border border-zinc-200 rounded-lg p-2 text-zinc-900 text-center font-mono w-24 focus:border-zinc-900 focus:outline-none text-sm"
            />
          </div>
        </div>
      )}

      {/* Main Timeline - Scrollable */}
      <div className="flex-1 overflow-y-auto p-2 md:p-4 space-y-1 relative pb-24 md:pb-20 scroll-smooth">
        {hours.map((hour) => {
          const fasting = isFasting(hour);
          const hourEntries = getEntriesForHour(hour);
          const isCurrent = hour === currentHour;
          const hasEntries = hourEntries.length > 0;

          return (
            <div 
                key={hour} 
                ref={isCurrent ? currentHourRef : null}
                className={`flex group border-l-[3px] ml-2 pl-3 md:pl-5 relative transition-all duration-300 ${isCurrent ? 'border-zinc-900' : 'border-zinc-200'} ${hasEntries ? 'min-h-[4.5rem]' : 'min-h-[3.5rem]'}`}
            >
               {/* Timeline Node */}
               <div className={`absolute -left-[9px] top-0 w-4 h-4 rounded-full border-4 border-zinc-50 transition-colors z-10 ${isCurrent ? 'bg-zinc-900 ring-4 ring-zinc-100' : 'bg-zinc-200 group-hover:bg-zinc-300'}`}></div>
              
              {/* Time Label */}
              <div className={`w-12 md:w-16 font-mono text-xs md:text-sm pt-0.5 font-medium shrink-0 transition-colors ${isCurrent ? 'text-zinc-900 font-bold' : 'text-zinc-400'}`}>
                {hour.toString().padStart(2, '0')}:00
              </div>

              {/* Content Area */}
              <div 
                className={`flex-1 rounded-xl p-2 mb-2 transition-all duration-300 flex flex-col justify-center ${
                  fasting 
                    ? 'bg-red-50/30 border border-red-50/50' 
                    : showFasting 
                      ? 'bg-green-50/30 border border-green-50/50'
                      : 'bg-transparent border border-transparent'
                }`}
              >
                <div className="flex flex-col gap-2">
                  {hourEntries.map(entry => {
                    const atom = getAtom(entry.atomId);
                    if (!atom) return null;

                    return (
                      <div 
                        key={entry.id}
                        onClick={() => toggleEntry(entry.id)}
                        className={`
                          relative overflow-hidden cursor-pointer rounded-lg p-3 flex items-start gap-3 transition-all shadow-sm
                          ${entry.completed ? 'bg-zinc-100 opacity-60' : 'bg-white hover:shadow-md hover:translate-x-0.5'}
                          border border-zinc-200
                        `}
                      >
                         <div className={`
                           w-1 absolute left-0 top-0 bottom-0
                           ${atom.category === AtomCategory.Food ? 'bg-orange-400' : 
                             atom.category === AtomCategory.Exercise ? 'bg-blue-400' :
                             atom.category === AtomCategory.Medication ? 'bg-purple-400' : 'bg-zinc-400'}
                         `}></div>
                        
                        {atom.image ? (
                          <img src={atom.image} alt={atom.name} className="w-9 h-9 rounded object-cover border border-zinc-100 shrink-0" />
                        ) : (
                             <div className="w-9 h-9 rounded bg-zinc-50 flex items-center justify-center shrink-0 text-lg">
                                 {atom.category === AtomCategory.Food ? '🍎' : atom.category === AtomCategory.Exercise ? '💪' : '⚡'}
                             </div>
                        )}
                        
                        <div className="flex-1 min-w-0">
                          <div className={`font-bold text-sm leading-tight ${entry.completed ? 'line-through text-zinc-400' : 'text-zinc-800'}`}>
                            {atom.name}
                          </div>
                          <div className="text-[10px] text-zinc-500 flex gap-2 items-center mt-0.5">
                            <span className="font-mono bg-zinc-100 px-1 rounded">{entry.time}</span>
                            {atom.calories && <span className="text-orange-600 font-medium">{atom.calories} kcal</span>}
                          </div>
                        </div>
                        
                        <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 mt-2 ${entry.completed ? 'border-zinc-400 bg-zinc-200' : 'border-zinc-300'}`}>
                           {entry.completed && <div className="w-2.5 h-2.5 rounded-full bg-zinc-500" />}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Floating Action Button (FAB) for Add Event */}
      <div className="absolute bottom-6 right-6 md:bottom-8 md:right-8 z-30 animate-in zoom-in duration-300">
        <button 
          onClick={() => {
            const now = new Date();
            const timeStr = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`;
            setNewEventTime(timeStr);
            setIsAddingEvent(true);
          }}
          className="bg-zinc-900 text-white w-14 h-14 rounded-full shadow-xl shadow-zinc-300 flex items-center justify-center text-3xl pb-1 hover:bg-zinc-800 transition-transform hover:scale-110 active:scale-95 border-2 border-white"
          aria-label="Add Event"
        >
          +
        </button>
      </div>

      {/* Manual Entry Modal */}
      {isAddingEvent && (
        <div className="fixed inset-0 bg-black/30 backdrop-blur-sm flex items-end md:items-center justify-center z-50 p-0 md:p-4">
          <div className="bg-white border-t md:border border-zinc-200 rounded-t-2xl md:rounded-2xl p-6 w-full max-w-sm shadow-2xl animate-in slide-in-from-bottom-10 md:zoom-in-95">
             <div className="flex justify-between items-center mb-5">
                <h3 className="text-xl font-bold text-zinc-900">Add Quick Event</h3>
                <button onClick={() => setIsAddingEvent(false)} className="p-2 -mr-2 text-zinc-400 hover:text-zinc-700 bg-zinc-50 rounded-full hover:bg-zinc-100 transition-colors">✕</button>
             </div>
            
            <div className="space-y-5">
              <div>
                <label className="block text-xs font-bold text-zinc-500 uppercase tracking-wider mb-1.5">Event Name</label>
                <input 
                  value={newEventName}
                  onChange={(e) => setNewEventName(e.target.value)}
                  placeholder="e.g. Read Book, Dentist"
                  className="w-full bg-zinc-50 border border-zinc-200 rounded-xl p-3 outline-none text-zinc-900 focus:border-zinc-900 focus:ring-1 focus:ring-zinc-900 transition-all text-base"
                  autoFocus
                />
              </div>

              <div className="flex gap-4">
                  <div className="flex-1">
                    <label className="block text-xs font-bold text-zinc-500 uppercase tracking-wider mb-1.5">Time</label>
                    <input 
                    type="time"
                    value={newEventTime}
                    onChange={(e) => setNewEventTime(e.target.value)}
                    className="w-full bg-zinc-50 border border-zinc-200 rounded-xl p-3 text-center text-zinc-900 outline-none focus:border-zinc-900 focus:ring-1 focus:ring-zinc-900 transition-all text-base font-mono"
                    />
                  </div>
                  <div className="flex-1">
                    <label className="block text-xs font-bold text-zinc-500 uppercase tracking-wider mb-1.5">Category</label>
                    <select 
                        value={newEventCategory}
                        onChange={(e) => setNewEventCategory(e.target.value as AtomCategory)}
                        className="w-full bg-zinc-50 border border-zinc-200 rounded-xl p-3 text-zinc-900 outline-none focus:border-zinc-900 text-base"
                    >
                        {Object.values(AtomCategory).map(cat => (
                        <option key={cat} value={cat}>{cat}</option>
                        ))}
                    </select>
                  </div>
              </div>

              <div className="pt-2">
                <button 
                  disabled={!newEventName || !newEventTime}
                  onClick={handleManualEntry}
                  className="w-full py-4 bg-zinc-900 text-white rounded-xl hover:bg-zinc-800 disabled:opacity-50 font-bold text-lg shadow-lg shadow-zinc-200 transition-all active:scale-[0.98]"
                >
                  Add to Schedule
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ScheduleView;
