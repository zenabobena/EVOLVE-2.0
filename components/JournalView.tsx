
import React, { useState } from 'react';
import { JournalEntry, ScheduleEntry, Atom, AtomCategory } from '../types';
import { findCorrelations } from '../services/geminiService';

interface JournalViewProps {
  entries: JournalEntry[];
  schedule: ScheduleEntry[];
  atoms: Atom[];
  addEntry: (entry: JournalEntry) => void;
  showWeight: boolean;
}

const JournalView: React.FC<JournalViewProps> = ({ entries, schedule, atoms, addEntry, showWeight }) => {
  const [note, setNote] = useState('');
  const [mood, setMood] = useState(5);
  const [energy, setEnergy] = useState(5);
  const [weight, setWeight] = useState('');
  const [correlation, setCorrelation] = useState('');
  const [analyzing, setAnalyzing] = useState(false);

  // Stats for Today
  const today = new Date().toISOString().split('T')[0];
  
  // Nutrition Logic: Matches FoodLog.tsx (All food/drink entries for today, regardless of completion)
  const nutritionEntries = schedule.filter(s => {
      const atom = atoms.find(a => a.id === s.atomId);
      return s.date === today && atom && (atom.category === AtomCategory.Food || atom.category === AtomCategory.Drink);
  });
  
  const nutritionAtoms = nutritionEntries.map(s => atoms.find(a => a.id === s.atomId)).filter(Boolean) as Atom[];
  
  const totalCalories = nutritionAtoms.reduce((acc, curr) => acc + (curr.calories || 0), 0);
  const totalProtein = nutritionAtoms.reduce((acc, curr) => acc + (curr.macros?.protein || 0), 0);

  // Productivity Logic: Completed items only
  const completedEntries = schedule.filter(s => s.date === today && s.completed);

  const handleSave = () => {
    const entry: JournalEntry = {
      id: Date.now().toString(),
      date: today,
      mood,
      energy,
      notes: note,
      weight: weight ? parseFloat(weight) : undefined,
      images: []
    };
    addEntry(entry);
    setNote('');
    alert("Journal Saved!");
  };

  const runAnalysis = async () => {
    setAnalyzing(true);
    try {
      // Use completed items for correlation analysis as that represents what actually happened
      const completedAtoms = completedEntries.map(s => atoms.find(a => a.id === s.atomId)).filter(Boolean) as Atom[];
      const atomNames = completedAtoms.map(a => a.name);
      const res = await findCorrelations(note, atomNames);
      setCorrelation(res || "No correlation found.");
    } catch (e) {
      console.error(e);
    } finally {
      setAnalyzing(false);
    }
  };

  return (
    <div className="h-full bg-zinc-50 overflow-y-auto p-4 md:p-6 pb-24 md:pb-6">
      <h2 className="text-2xl md:text-3xl font-bold text-zinc-900 mb-6">Daily Journal</h2>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6 mb-8">
        {/* Stats Card */}
        <div className="bg-white border border-zinc-200 rounded-2xl p-4 md:p-6 shadow-sm">
          <h3 className="text-lg font-medium text-zinc-500 mb-4">Today's Intake</h3>
          <div className="flex items-end gap-2 mb-2">
            <span className="text-4xl font-bold text-zinc-900">{totalCalories}</span>
            <span className="text-zinc-500 mb-1">kcal</span>
          </div>
          <div className="w-full bg-zinc-100 h-2 rounded-full overflow-hidden">
             <div className="bg-orange-400 h-full" style={{ width: `${Math.min((totalCalories / 2500) * 100, 100)}%` }}></div>
          </div>
          <div className="mt-4 flex gap-4 text-sm text-zinc-500">
             <div>Protein: <span className="text-zinc-900 font-medium">{Math.round(totalProtein)}g</span></div>
             <div>Items Logged: <span className="text-zinc-900 font-medium">{completedEntries.length}</span></div>
          </div>
        </div>

        {/* Inputs Card */}
        <div className="bg-white border border-zinc-200 rounded-2xl p-4 md:p-6 shadow-sm">
           <h3 className="text-lg font-medium text-zinc-500 mb-4">Vitals</h3>
           <div className="space-y-4">
             <div className="flex justify-between items-center">
                <label className="text-zinc-700 font-medium">Mood (1-10)</label>
                <input type="range" min="1" max="10" value={mood} onChange={(e) => setMood(parseInt(e.target.value))} className="w-1/2 accent-zinc-900"/>
                <span className="text-zinc-900 font-bold w-6">{mood}</span>
             </div>
             <div className="flex justify-between items-center">
                <label className="text-zinc-700 font-medium">Energy (1-10)</label>
                <input type="range" min="1" max="10" value={energy} onChange={(e) => setEnergy(parseInt(e.target.value))} className="w-1/2 accent-zinc-900"/>
                <span className="text-zinc-900 font-bold w-6">{energy}</span>
             </div>
             {showWeight && (
              <div className="flex justify-between items-center animate-in fade-in slide-in-from-top-1">
                  <label className="text-zinc-700 font-medium">Weight (kg)</label>
                  <input type="number" value={weight} onChange={(e) => setWeight(e.target.value)} className="bg-zinc-50 border border-zinc-200 rounded p-1 w-24 text-zinc-900 outline-none focus:border-zinc-400"/>
              </div>
             )}
           </div>
        </div>
      </div>

      {/* Note Area */}
      <div className="mb-6">
        <label className="block text-zinc-600 mb-2 font-medium">Notes & Observations</label>
        <textarea 
          className="w-full bg-white border border-zinc-200 rounded-xl p-4 text-zinc-900 outline-none focus:border-zinc-400 h-32 shadow-sm"
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </div>

      <div className="flex flex-col md:flex-row gap-4 mb-8">
        <button onClick={handleSave} className="flex-1 bg-zinc-900 text-white font-bold py-3 rounded-xl hover:bg-zinc-800 transition-colors shadow-sm">
          Log Entry
        </button>
        <button onClick={runAnalysis} disabled={analyzing} className="flex-1 border border-zinc-300 text-zinc-700 font-bold py-3 rounded-xl hover:bg-zinc-50 transition-colors">
          {analyzing ? 'Analyzing...' : 'Analyze Correlations'}
        </button>
      </div>

      {correlation && (
        <div className="bg-gradient-to-br from-white to-zinc-50 border border-zinc-200 p-6 rounded-2xl relative overflow-hidden shadow-sm">
          <div className="absolute top-0 right-0 p-4 opacity-10 text-6xl grayscale">🤖</div>
          <h3 className="text-zinc-900 font-bold mb-2">Gemini Insight</h3>
          <p className="text-zinc-700 whitespace-pre-line">{correlation}</p>
        </div>
      )}
    </div>
  );
};

export default JournalView;
