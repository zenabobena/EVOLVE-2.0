
import React from 'react';
import { UserSettings, AtomCategory, ScheduleEntry, JournalEntry, Atom } from '../types';

interface DashboardProps {
  settings: UserSettings;
  updateSettings: (newSettings: UserSettings) => void;
  schedule: ScheduleEntry[];
  journal: JournalEntry[];
  atoms: Atom[];
}

const Dashboard: React.FC<DashboardProps> = ({ settings, updateSettings, schedule, journal, atoms }) => {
  const toggleSetting = (key: keyof UserSettings) => {
    updateSettings({ ...settings, [key]: !settings[key] });
  };

  const toggleCategory = (category: AtomCategory) => {
    const current = settings.visibleCategories;
    const isSelected = current.includes(category);
    let newCategories;
    
    if (isSelected) {
      newCategories = current.filter(c => c !== category);
    } else {
      newCategories = [...current, category];
    }
    
    updateSettings({ ...settings, visibleCategories: newCategories });
  };

  const downloadCSV = (content: string, filename: string) => {
    const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    if (link.download !== undefined) {
      const url = URL.createObjectURL(blob);
      link.setAttribute('href', url);
      link.setAttribute('download', filename);
      link.style.visibility = 'hidden';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
  };

  const exportSchedule = () => {
    const headers = ['Date', 'Time', 'Event', 'Category', 'Status', 'Calories', 'Protein (g)', 'Carbs (g)', 'Fats (g)', 'Notes'];
    
    // Sort by Date then Time
    const sortedSchedule = [...schedule].sort((a, b) => {
        if (a.date !== b.date) return a.date.localeCompare(b.date);
        return a.time.localeCompare(b.time);
    });

    const rows = sortedSchedule.map(entry => {
      const atom = atoms.find(a => a.id === entry.atomId);
      const name = atom ? atom.name.replace(/"/g, '""') : 'Unknown';
      const category = atom ? atom.category : '';
      const notes = atom?.description ? atom.description.replace(/(\r\n|\n|\r)/gm, " ").replace(/"/g, '""') : '';
      const status = entry.completed ? 'Completed' : 'Pending';
      const cals = atom?.calories || '';
      const p = atom?.macros?.protein || '';
      const c = atom?.macros?.carbs || '';
      const f = atom?.macros?.fats || '';

      return [entry.date, entry.time, `"${name}"`, category, status, cals, p, c, f, `"${notes}"`].join(',');
    });

    const csvContent = [headers.join(','), ...rows].join('\n');
    downloadCSV(csvContent, `evolve_schedule_export_${new Date().toISOString().split('T')[0]}.csv`);
  };

  const exportJournal = () => {
     const headers = ['Date', 'Mood (1-10)', 'Energy (1-10)', 'Weight', 'Notes'];
     
     const sortedJournal = [...journal].sort((a, b) => a.date.localeCompare(b.date));

     const rows = sortedJournal.map(entry => {
         const notes = entry.notes ? entry.notes.replace(/(\r\n|\n|\r)/gm, " ").replace(/"/g, '""') : '';
         return [entry.date, entry.mood, entry.energy, entry.weight || '', `"${notes}"`].join(',');
     });
     const csvContent = [headers.join(','), ...rows].join('\n');
     downloadCSV(csvContent, `evolve_journal_export_${new Date().toISOString().split('T')[0]}.csv`);
  };

  return (
    <div className="h-full bg-zinc-50 overflow-y-auto p-4 md:p-6 pb-24 md:pb-6">
      <div className="mb-6 md:mb-8">
        <h2 className="text-2xl md:text-3xl font-bold text-zinc-900 mb-2">My Dashboard</h2>
        <p className="text-zinc-500 text-sm md:text-base">Customize your experience and manage your data.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6">
        {/* Features Card */}
        <div className="bg-white border border-zinc-200 rounded-2xl p-4 md:p-6 shadow-sm">
          <h3 className="text-lg md:text-xl font-bold text-zinc-900 mb-4 md:mb-6 flex items-center gap-2">
            <span>⚙️</span> Features
          </h3>
          
          <div className="space-y-4 md:space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <div className="font-medium text-zinc-900">Intermittent Fasting</div>
                <div className="text-xs md:text-sm text-zinc-500">Show fasting/feasting windows</div>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input 
                  type="checkbox" 
                  checked={settings.showFasting} 
                  onChange={() => toggleSetting('showFasting')} 
                  className="sr-only peer" 
                />
                <div className="w-11 h-6 bg-zinc-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-zinc-900"></div>
              </label>
            </div>

            <div className="flex items-center justify-between">
              <div>
                <div className="font-medium text-zinc-900">Nutrition Tracking</div>
                <div className="text-xs md:text-sm text-zinc-500">Track calories, protein, carbs & fats</div>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input 
                  type="checkbox" 
                  checked={settings.showCalories} 
                  onChange={() => toggleSetting('showCalories')} 
                  className="sr-only peer" 
                />
                <div className="w-11 h-6 bg-zinc-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-zinc-900"></div>
              </label>
            </div>

            <div className="flex items-center justify-between">
              <div>
                <div className="font-medium text-zinc-900">Weight & BMI Tracking</div>
                <div className="text-xs md:text-sm text-zinc-500">Log body metrics in Journal</div>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input 
                  type="checkbox" 
                  checked={settings.showWeightBMI} 
                  onChange={() => toggleSetting('showWeightBMI')} 
                  className="sr-only peer" 
                />
                <div className="w-11 h-6 bg-zinc-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-zinc-900"></div>
              </label>
            </div>
          </div>
        </div>

        {/* Categories Card */}
        <div className="bg-white border border-zinc-200 rounded-2xl p-4 md:p-6 shadow-sm">
          <h3 className="text-lg md:text-xl font-bold text-zinc-900 mb-4 md:mb-6 flex items-center gap-2">
            <span>🏷️</span> Active Categories
          </h3>
          <p className="text-xs md:text-sm text-zinc-500 mb-4">Select the categories you want to track.</p>
          
          <div className="space-y-3">
            {Object.values(AtomCategory).map((cat) => (
              <label key={cat} className="flex items-center gap-3 p-3 rounded-xl border border-zinc-100 hover:bg-zinc-50 cursor-pointer transition-colors">
                <input 
                  type="checkbox" 
                  checked={settings.visibleCategories.includes(cat)} 
                  onChange={() => toggleCategory(cat)}
                  className="w-5 h-5 rounded border-zinc-300 text-zinc-900 focus:ring-zinc-900 accent-zinc-900" 
                />
                <span className="font-medium text-zinc-700">{cat}</span>
              </label>
            ))}
          </div>
        </div>
      </div>
      
      {/* Data Export Section */}
      <div className="mt-6 bg-white border border-zinc-200 rounded-2xl p-4 md:p-6 shadow-sm">
         <h3 className="text-lg md:text-xl font-bold text-zinc-900 mb-4 flex items-center gap-2">
            <span>💾</span> Data Management
         </h3>
         <p className="text-sm text-zinc-500 mb-6 max-w-2xl">
            Export your personal data including schedule, food logs, and journal entries in CSV format for backup or external analysis.
         </p>
         <div className="flex flex-col sm:flex-row gap-4">
             <button 
                onClick={exportSchedule}
                className="flex items-center justify-center gap-2 px-6 py-3 bg-zinc-100 text-zinc-900 rounded-xl font-bold border border-zinc-200 hover:bg-zinc-200 transition-colors"
             >
                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>
                Export Schedule & Food
             </button>
             <button 
                onClick={exportJournal}
                className="flex items-center justify-center gap-2 px-6 py-3 bg-zinc-100 text-zinc-900 rounded-xl font-bold border border-zinc-200 hover:bg-zinc-200 transition-colors"
             >
                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>
                Export Journal
             </button>
         </div>
      </div>

      <div className="mt-8 bg-zinc-900 text-white rounded-xl p-4 md:p-6 flex flex-col md:flex-row items-center justify-between gap-4">
        <div>
           <h4 className="font-bold text-lg">Tip</h4>
           <p className="text-zinc-400 text-sm">Disabling a category will hide its Atoms from your library, but existing schedule entries will remain safe.</p>
        </div>
        <div className="text-2xl">💡</div>
      </div>
    </div>
  );
};

export default Dashboard;
