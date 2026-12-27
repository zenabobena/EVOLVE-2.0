
import React, { useState, useEffect } from 'react';
import { Atom, AtomCategory, ScheduleEntry } from '../types';
import { analyzeAtomImage, analyzeFoodText } from '../services/geminiService';

interface FoodLogProps {
  schedule: ScheduleEntry[];
  atoms: Atom[];
  logFood: (atomId: string, time: string, date?: string) => void;
  addAtom: (atom: Atom) => void;
  updateAtom: (atom: Atom) => void;
  updateScheduleEntry: (id: string, updates: Partial<ScheduleEntry>) => void;
  deleteScheduleEntry: (id: string) => void;
  showCaloriesDefault: boolean;
}

const FoodLog: React.FC<FoodLogProps> = ({ 
  schedule, 
  atoms, 
  logFood, 
  addAtom, 
  updateAtom, 
  updateScheduleEntry,
  deleteScheduleEntry,
  showCaloriesDefault 
}) => {
  const [showCalories, setShowCalories] = useState(showCaloriesDefault);
  const [isLogging, setIsLogging] = useState(false);
  const [activeTab, setActiveTab] = useState<'library' | 'create'>('library');
  
  useEffect(() => {
    setShowCalories(showCaloriesDefault);
  }, [showCaloriesDefault]);

  // Viewing State
  const [viewingEntry, setViewingEntry] = useState<{entry: ScheduleEntry, atom: Atom} | null>(null);

  // Editing State
  const [editingEntry, setEditingEntry] = useState<{entry: ScheduleEntry, atom: Atom} | null>(null);

  // Creation/Editing Form State
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newImage, setNewImage] = useState('');
  const [newCalories, setNewCalories] = useState<number | ''>('');
  const [newMacros, setNewMacros] = useState({ protein: 0, carbs: 0, fats: 0 });
  const [newTime, setNewTime] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  
  // Filter for library
  const [searchTerm, setSearchTerm] = useState('');

  // Derived Data
  const today = new Date().toISOString().split('T')[0];
  const foodEntries = schedule
    .filter(s => s.date === today)
    .map(s => {
      const atom = atoms.find(a => a.id === s.atomId);
      return { ...s, atom };
    })
    .filter(item => item.atom && (item.atom.category === AtomCategory.Food || item.atom.category === AtomCategory.Drink))
    .sort((a, b) => a.time.localeCompare(b.time));

  const totalCalories = foodEntries.reduce((acc, curr) => acc + (curr.atom?.calories || 0), 0);
  const totalMacros = foodEntries.reduce((acc, curr) => ({
    protein: acc.protein + (curr.atom?.macros?.protein || 0),
    carbs: acc.carbs + (curr.atom?.macros?.carbs || 0),
    fats: acc.fats + (curr.atom?.macros?.fats || 0),
  }), { protein: 0, carbs: 0, fats: 0 });

  // Reset form when modal closes
  useEffect(() => {
    if (!isLogging && !editingEntry) {
        setNewName('');
        setNewDesc('');
        setNewImage('');
        setNewCalories('');
        setNewMacros({ protein: 0, carbs: 0, fats: 0 });
        setNewTime('');
    }
  }, [isLogging, editingEntry]);

  // Populate form when editing starts
  useEffect(() => {
    if (editingEntry) {
        setNewName(editingEntry.atom.name);
        setNewDesc(editingEntry.atom.description || '');
        setNewImage(editingEntry.atom.image || '');
        setNewCalories(editingEntry.atom.calories || '');
        setNewMacros(editingEntry.atom.macros || { protein: 0, carbs: 0, fats: 0 });
        setNewTime(editingEntry.entry.time);
    }
  }, [editingEntry]);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = async () => {
        const base64 = reader.result as string;
        setNewImage(base64);
        setIsAnalyzing(true);
        try {
           const rawBase64 = base64.split(',')[1];
           const data = await analyzeAtomImage(rawBase64);
           if (data.name) setNewName(data.name);
           
           // Append assumptions to description
           let desc = data.description || '';
           if (data.servingSizeAssumption) {
             desc = desc ? `${desc}\n(Note: ${data.servingSizeAssumption})` : `(Note: ${data.servingSizeAssumption})`;
           }
           if (desc) setNewDesc(desc);

           if (data.calories) setNewCalories(data.calories);
           if (data.macros) setNewMacros(data.macros);
        } catch (err) {
            console.error(err);
        } finally {
            setIsAnalyzing(false);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const handleTextAnalysis = async () => {
    const text = [newName, newDesc].filter(Boolean).join(' ');
    if (!text) return;

    setIsAnalyzing(true);
    try {
        const data = await analyzeFoodText(text);
        if (data.calories) setNewCalories(data.calories);
        if (data.macros) setNewMacros(data.macros);
        
        // Show assumptions in description field so user can verify
        if (data.servingSizeAssumption) {
            setNewDesc(prev => {
                const note = `(Note: ${data.servingSizeAssumption})`;
                // Prevent duplicate notes
                if (prev.includes(data.servingSizeAssumption)) return prev;
                return prev ? `${prev}\n${note}` : note;
            });
        }
    } catch(e) {
        console.error(e);
    } finally {
        setIsAnalyzing(false);
    }
  };

  const handleCreateAndLog = () => {
    if (!newName) return;
    
    const newAtom: Atom = {
      id: Date.now().toString(),
      name: newName,
      category: AtomCategory.Food,
      image: newImage,
      description: newDesc,
      calories: typeof newCalories === 'number' ? newCalories : undefined,
      macros: newMacros
    };
    
    addAtom(newAtom);
    
    const now = new Date();
    const timeStr = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`;
    logFood(newAtom.id, timeStr);
    
    setIsLogging(false);
  };

  const handleUpdateEntry = () => {
      if (!editingEntry || !newName) return;

      // Update Atom
      const updatedAtom: Atom = {
          ...editingEntry.atom,
          name: newName,
          description: newDesc,
          image: newImage,
          calories: typeof newCalories === 'number' ? newCalories : undefined,
          macros: newMacros
      };
      updateAtom(updatedAtom);

      // Update Schedule Entry (Time)
      if (newTime !== editingEntry.entry.time) {
          updateScheduleEntry(editingEntry.entry.id, { time: newTime });
      }

      setEditingEntry(null);
  };

  const handleDeleteEntry = () => {
      if (!editingEntry) return;
      if (window.confirm("Are you sure you want to delete this entry?")) {
          deleteScheduleEntry(editingEntry.entry.id);
          setEditingEntry(null);
      }
  };

  const availableFoodAtoms = atoms.filter(a => 
    !a.isHidden && 
    (a.category === AtomCategory.Food || a.category === AtomCategory.Drink) &&
    a.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="h-full bg-zinc-50 flex flex-col p-4 md:p-6 overflow-hidden">
      <header className="flex justify-between items-center mb-4 md:mb-6 shrink-0">
        <div>
          <h2 className="text-xl md:text-2xl font-bold text-zinc-900">Food Log</h2>
          <p className="text-zinc-500 text-sm">{today}</p>
        </div>
        {showCaloriesDefault && (
          <div className="flex items-center gap-2 md:gap-3">
              <span className={`text-[10px] md:text-xs font-bold uppercase tracking-wider ${showCalories ? 'text-zinc-900' : 'text-zinc-400'}`}>
                  {showCalories ? 'Show' : 'Hide'}
              </span>
              <button 
                  onClick={() => setShowCalories(!showCalories)}
                  className={`w-10 h-5 md:w-12 md:h-6 rounded-full relative transition-colors ${showCalories ? 'bg-zinc-900' : 'bg-zinc-300'}`}
              >
                  <div className={`absolute top-0.5 md:top-1 w-4 h-4 bg-white rounded-full transition-all ${showCalories ? 'left-5 md:left-7' : 'left-0.5 md:left-1'}`}></div>
              </button>
          </div>
        )}
      </header>

      {/* Summary Card */}
      {showCalories && showCaloriesDefault && (
        <div className="bg-white border border-zinc-200 rounded-2xl p-4 md:p-6 shadow-sm mb-4 md:mb-6 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 animate-in fade-in slide-in-from-top-4 shrink-0">
           <div>
             <p className="text-zinc-500 text-xs font-bold uppercase tracking-wide mb-1">Total Intake</p>
             <div className="flex items-baseline gap-1">
               <span className="text-3xl md:text-4xl font-bold text-zinc-900">{totalCalories}</span>
               <span className="text-zinc-400 text-sm">kcal</span>
             </div>
           </div>
           
           {/* Macros - Wraps on mobile */}
           <div className="w-full sm:w-auto flex justify-between sm:justify-start gap-4 sm:gap-6 text-sm border-t sm:border-t-0 border-zinc-100 pt-3 sm:pt-0">
             <div className="text-center">
               <div className="font-bold text-zinc-900">{Math.round(totalMacros.protein)}g</div>
               <div className="text-zinc-400 text-xs">Protein</div>
             </div>
             <div className="text-center">
               <div className="font-bold text-zinc-900">{Math.round(totalMacros.carbs)}g</div>
               <div className="text-zinc-400 text-xs">Carbs</div>
             </div>
             <div className="text-center">
               <div className="font-bold text-zinc-900">{Math.round(totalMacros.fats)}g</div>
               <div className="text-zinc-400 text-xs">Fats</div>
             </div>
           </div>
        </div>
      )}

      {/* Food List */}
      <div className="flex-1 overflow-y-auto space-y-3 pb-24 md:pb-20">
        {foodEntries.length === 0 && (
            <div className="text-center text-zinc-400 mt-10">
                No food logged yet today.
            </div>
        )}
        {foodEntries.map((entry) => (
          <div 
            key={entry.id} 
            onClick={() => setViewingEntry({ entry, atom: entry.atom! })}
            className="bg-white border border-zinc-200 rounded-xl p-3 md:p-4 flex items-center gap-3 md:gap-4 shadow-sm group hover:border-zinc-300 transition-all cursor-pointer min-h-[4.5rem]"
          >
            {entry.atom?.image ? (
              <img src={entry.atom.image} alt={entry.atom.name} className="w-12 h-12 rounded-lg object-cover bg-zinc-100 shrink-0" />
            ) : (
              <div className="w-12 h-12 rounded-lg bg-zinc-100 flex items-center justify-center text-xl shrink-0">
                 {entry.atom?.category === AtomCategory.Drink ? '🥤' : '🍽️'}
              </div>
            )}
            
            <div className="flex-1 min-w-0">
              <h3 className="font-medium text-zinc-900 line-clamp-2 leading-tight">{entry.atom?.name}</h3>
              {entry.atom?.description && <p className="text-xs text-zinc-500 line-clamp-1 mt-0.5">{entry.atom.description.replace(/\n/g, ' ')}</p>}
              <p className="text-xs text-zinc-400 mt-0.5">{entry.time}</p>
            </div>

            {showCalories && showCaloriesDefault && entry.atom?.calories && (
              <div className="text-right mr-1 md:mr-2 shrink-0">
                <div className="font-bold text-zinc-900">{entry.atom.calories}</div>
                <div className="text-xs text-zinc-400">kcal</div>
              </div>
            )}

            <button 
                onClick={(e) => {
                    e.stopPropagation();
                    setEditingEntry({ entry, atom: entry.atom! });
                }}
                className="p-2 -mr-2 text-zinc-300 hover:text-zinc-900 active:text-zinc-900"
                title="Edit Entry"
            >
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
                    <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
                </svg>
            </button>
          </div>
        ))}
      </div>

      {/* Floating Action Button */}
      <div className="absolute bottom-6 right-6 md:bottom-8 md:right-8 z-20">
        <button 
          onClick={() => setIsLogging(true)}
          className="bg-zinc-900 text-white w-14 h-14 rounded-full shadow-lg flex items-center justify-center text-2xl hover:bg-zinc-800 transition-transform hover:scale-105 active:scale-95"
        >
          +
        </button>
      </div>

      {/* View Details Modal - Mobile Optimized */}
      {viewingEntry && (
        <div className="fixed inset-0 bg-black/20 backdrop-blur-sm z-50 flex items-end md:items-center justify-center p-0 md:p-4">
          <div className="bg-white w-full md:max-w-md rounded-t-2xl md:rounded-2xl shadow-xl overflow-hidden flex flex-col max-h-[90vh] animate-in slide-in-from-bottom-10 md:zoom-in-95">
            <div className="p-4 border-b border-zinc-100 flex justify-between items-center bg-zinc-50 shrink-0">
               <h3 className="font-bold text-lg text-zinc-900 truncate pr-4">{viewingEntry.atom.name}</h3>
               <button onClick={() => setViewingEntry(null)} className="text-zinc-400 hover:text-zinc-700 p-2">✕</button>
            </div>

            <div className="p-4 overflow-y-auto">
               {viewingEntry.atom.image && (
                 <img src={viewingEntry.atom.image} alt={viewingEntry.atom.name} className="w-full h-48 object-cover rounded-xl mb-6 shadow-sm" />
               )}

               <div className="flex justify-between items-end mb-6">
                 <div>
                   <span className="text-zinc-400 text-xs font-bold uppercase tracking-wider block mb-1">Time Logged</span>
                   <span className="text-2xl font-mono text-zinc-900">{viewingEntry.entry.time}</span>
                 </div>
                 {viewingEntry.atom.calories !== undefined && (
                   <div className="text-right">
                      <span className="text-3xl font-bold text-zinc-900">{viewingEntry.atom.calories}</span>
                      <span className="text-zinc-500 text-sm ml-1 font-medium">kcal</span>
                   </div>
                 )}
               </div>

               {viewingEntry.atom.macros && (
                 <div className="grid grid-cols-3 gap-3 mb-6">
                    <div className="bg-zinc-50 rounded-xl p-3 border border-zinc-100 text-center">
                       <div className="text-lg font-bold text-zinc-900">{viewingEntry.atom.macros.protein}g</div>
                       <div className="text-[10px] text-zinc-500 uppercase tracking-wide font-medium">Protein</div>
                    </div>
                    <div className="bg-zinc-50 rounded-xl p-3 border border-zinc-100 text-center">
                       <div className="text-lg font-bold text-zinc-900">{viewingEntry.atom.macros.carbs}g</div>
                       <div className="text-[10px] text-zinc-500 uppercase tracking-wide font-medium">Carbs</div>
                    </div>
                    <div className="bg-zinc-50 rounded-xl p-3 border border-zinc-100 text-center">
                       <div className="text-lg font-bold text-zinc-900">{viewingEntry.atom.macros.fats}g</div>
                       <div className="text-[10px] text-zinc-500 uppercase tracking-wide font-medium">Fats</div>
                    </div>
                 </div>
               )}

               <div>
                  <h4 className="text-xs font-bold text-zinc-500 uppercase tracking-wider mb-3">Description & Notes</h4>
                  <div className="bg-zinc-50 rounded-xl p-4 border border-zinc-100 text-zinc-700 text-sm leading-relaxed whitespace-pre-wrap">
                      {viewingEntry.atom.description || 'No additional details provided.'}
                  </div>
               </div>

               <div className="mt-8 flex gap-3">
                  <button 
                    onClick={() => setViewingEntry(null)}
                    className="flex-1 py-3.5 rounded-xl border border-zinc-200 text-zinc-700 font-medium hover:bg-zinc-50 transition-colors"
                  >
                    Close
                  </button>
                  <button 
                    onClick={() => {
                        setEditingEntry(viewingEntry);
                        setViewingEntry(null);
                    }}
                    className="flex-1 py-3.5 rounded-xl bg-zinc-900 text-white font-bold hover:bg-zinc-800 transition-colors"
                  >
                    Edit Entry
                  </button>
               </div>
            </div>
          </div>
        </div>
      )}

      {/* Logging Modal - Mobile Optimized */}
      {isLogging && (
        <div className="fixed inset-0 bg-black/20 backdrop-blur-sm z-50 flex items-end md:items-center justify-center p-0 md:p-4">
          <div className="bg-white w-full md:max-w-md rounded-t-2xl md:rounded-2xl shadow-xl overflow-hidden flex flex-col max-h-[90vh] md:max-h-[85vh] animate-in slide-in-from-bottom-10 md:zoom-in-95">
            <div className="p-4 border-b border-zinc-100 flex justify-between items-center bg-zinc-50 shrink-0">
               <h3 className="font-bold text-lg text-zinc-900">Log Food</h3>
               <button onClick={() => setIsLogging(false)} className="text-zinc-400 hover:text-zinc-700 p-2">✕</button>
            </div>

            <div className="flex p-2 gap-2 bg-zinc-50 border-b border-zinc-100 shrink-0">
                <button 
                  onClick={() => setActiveTab('library')}
                  className={`flex-1 py-2 rounded-lg text-sm font-medium transition-colors ${activeTab === 'library' ? 'bg-white shadow-sm text-zinc-900' : 'text-zinc-500 hover:bg-zinc-100'}`}
                >
                    Library
                </button>
                <button 
                  onClick={() => setActiveTab('create')}
                  className={`flex-1 py-2 rounded-lg text-sm font-medium transition-colors ${activeTab === 'create' ? 'bg-white shadow-sm text-zinc-900' : 'text-zinc-500 hover:bg-zinc-100'}`}
                >
                    Create New
                </button>
            </div>

            <div className="p-4 overflow-y-auto">
                {activeTab === 'library' && (
                    <div className="space-y-4">
                        <input 
                            placeholder="Search food..." 
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="w-full bg-zinc-50 border border-zinc-200 rounded-xl p-3 outline-none text-base"
                            autoFocus
                        />
                        <div className="space-y-2">
                            {availableFoodAtoms.map(atom => (
                                <button
                                    key={atom.id}
                                    onClick={() => {
                                        const now = new Date();
                                        const timeStr = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`;
                                        logFood(atom.id, timeStr);
                                        setIsLogging(false);
                                    }}
                                    className="w-full flex items-center gap-3 p-3 rounded-xl hover:bg-zinc-50 border border-transparent hover:border-zinc-200 transition-all text-left group min-h-[4rem]"
                                >
                                    {atom.image ? (
                                        <img src={atom.image} className="w-10 h-10 rounded object-cover" alt="" />
                                    ) : (
                                        <div className="w-10 h-10 bg-zinc-100 rounded flex items-center justify-center text-xl">🍽️</div>
                                    )}
                                    <div className="flex-1">
                                        <div className="font-medium text-zinc-900 text-sm md:text-base">{atom.name}</div>
                                        <div className="text-xs text-zinc-400">{atom.calories} kcal</div>
                                    </div>
                                    <div className="text-zinc-300 group-hover:text-zinc-900">→</div>
                                </button>
                            ))}
                        </div>
                    </div>
                )}

                {activeTab === 'create' && (
                    <div className="space-y-4">
                        <div className="bg-zinc-50 border border-zinc-200 border-dashed rounded-xl p-6 text-center">
                            {newImage ? (
                                <img src={newImage} alt="Preview" className="h-32 mx-auto rounded object-cover mb-2"/>
                            ) : (
                                <div className="text-4xl mb-2">📸</div>
                            )}
                            <input 
                                type="file" 
                                accept="image/*"
                                id="food-upload"
                                className="hidden" 
                                onChange={handleImageUpload}
                            />
                            <label htmlFor="food-upload" className="block text-sm text-blue-600 font-medium cursor-pointer hover:underline p-2">
                                {isAnalyzing ? 'Analyzing with Gemini...' : 'Upload Photo to Auto-Fill'}
                            </label>
                        </div>

                        <div>
                            <label className="text-xs font-bold text-zinc-500 uppercase">Name</label>
                            <input 
                                value={newName}
                                onChange={(e) => setNewName(e.target.value)}
                                className="w-full border-b border-zinc-200 py-2 outline-none text-zinc-900 bg-transparent focus:border-zinc-900 transition-colors text-base"
                                placeholder="e.g. Avocado Toast"
                            />
                        </div>

                        <div>
                            <div className="flex justify-between items-center mb-1">
                                <label className="text-xs font-bold text-zinc-500 uppercase">Description / Details</label>
                                <button 
                                    onClick={handleTextAnalysis}
                                    disabled={isAnalyzing || (!newName && !newDesc)}
                                    className="text-xs text-blue-600 font-medium hover:underline disabled:opacity-50 flex items-center gap-1 p-1"
                                >
                                    {isAnalyzing ? 'Calculating...' : '✨ Calculate Nutrition'}
                                </button>
                            </div>
                            <textarea 
                                value={newDesc}
                                onChange={(e) => setNewDesc(e.target.value)}
                                className="w-full border-b border-zinc-200 py-2 outline-none text-zinc-900 bg-transparent focus:border-zinc-900 transition-colors resize-none h-20 placeholder:text-zinc-300 text-base"
                                placeholder="e.g. 2 slices sourdough, half avocado, chili flakes"
                            />
                        </div>

                        {showCaloriesDefault && (
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="text-xs font-bold text-zinc-500 uppercase">Calories</label>
                                    <input 
                                        type="number"
                                        value={newCalories}
                                        onChange={(e) => setNewCalories(parseInt(e.target.value))}
                                        className="w-full border-b border-zinc-200 py-2 outline-none text-zinc-900 bg-transparent focus:border-zinc-900 transition-colors text-base"
                                        placeholder="0"
                                    />
                                </div>
                                <div>
                                    <label className="text-xs font-bold text-zinc-500 uppercase">Protein (g)</label>
                                    <input 
                                        type="number"
                                        value={newMacros.protein}
                                        onChange={(e) => setNewMacros({...newMacros, protein: parseInt(e.target.value)})}
                                        className="w-full border-b border-zinc-200 py-2 outline-none text-zinc-900 bg-transparent focus:border-zinc-900 transition-colors text-base"
                                    />
                                </div>
                                <div>
                                    <label className="text-xs font-bold text-zinc-500 uppercase">Carbs (g)</label>
                                    <input 
                                        type="number"
                                        value={newMacros.carbs}
                                        onChange={(e) => setNewMacros({...newMacros, carbs: parseInt(e.target.value)})}
                                        className="w-full border-b border-zinc-200 py-2 outline-none text-zinc-900 bg-transparent focus:border-zinc-900 transition-colors text-base"
                                    />
                                </div>
                                <div>
                                    <label className="text-xs font-bold text-zinc-500 uppercase">Fats (g)</label>
                                    <input 
                                        type="number"
                                        value={newMacros.fats}
                                        onChange={(e) => setNewMacros({...newMacros, fats: parseInt(e.target.value)})}
                                        className="w-full border-b border-zinc-200 py-2 outline-none text-zinc-900 bg-transparent focus:border-zinc-900 transition-colors text-base"
                                    />
                                </div>
                            </div>
                        )}

                        <button 
                            onClick={handleCreateAndLog}
                            disabled={!newName}
                            className="w-full bg-zinc-900 text-white py-3.5 rounded-xl font-bold hover:bg-zinc-800 disabled:opacity-50 mt-4 mb-2"
                        >
                            Log Food
                        </button>
                    </div>
                )}
            </div>
          </div>
        </div>
      )}

      {/* Edit Entry Modal - Mobile Optimized */}
      {editingEntry && (
        <div className="fixed inset-0 bg-black/20 backdrop-blur-sm z-50 flex items-end md:items-center justify-center p-0 md:p-4">
          <div className="bg-white w-full md:max-w-md rounded-t-2xl md:rounded-2xl shadow-xl overflow-hidden flex flex-col max-h-[90vh] animate-in slide-in-from-bottom-10 md:zoom-in-95">
            <div className="p-4 border-b border-zinc-100 flex justify-between items-center bg-zinc-50 shrink-0">
               <h3 className="font-bold text-lg text-zinc-900">Edit Entry</h3>
               <button onClick={() => setEditingEntry(null)} className="text-zinc-400 hover:text-zinc-700 p-2">✕</button>
            </div>

            <div className="p-4 overflow-y-auto space-y-4">
                {newImage && (
                    <img src={newImage} alt="Preview" className="h-32 w-full rounded-xl object-cover mb-2 border border-zinc-100"/>
                )}

                <div>
                    <label className="text-xs font-bold text-zinc-500 uppercase">Name</label>
                    <input 
                        value={newName}
                        onChange={(e) => setNewName(e.target.value)}
                        className="w-full border-b border-zinc-200 py-2 outline-none text-zinc-900 bg-transparent focus:border-zinc-900 transition-colors text-base"
                    />
                </div>
                
                <div>
                   <label className="text-xs font-bold text-zinc-500 uppercase">Time</label>
                   <input 
                       type="time"
                       value={newTime}
                       onChange={(e) => setNewTime(e.target.value)}
                       className="w-full border-b border-zinc-200 py-2 outline-none text-zinc-900 bg-transparent focus:border-zinc-900 transition-colors text-base"
                   />
                </div>

                <div>
                    <div className="flex justify-between items-center mb-1">
                        <label className="text-xs font-bold text-zinc-500 uppercase">Description / Details</label>
                        <button 
                            onClick={handleTextAnalysis}
                            disabled={isAnalyzing || (!newName && !newDesc)}
                            className="text-xs text-blue-600 font-medium hover:underline disabled:opacity-50 flex items-center gap-1 p-1"
                        >
                            {isAnalyzing ? 'Recalculating...' : '✨ Recalculate Nutrition'}
                        </button>
                    </div>
                    <textarea 
                        value={newDesc}
                        onChange={(e) => setNewDesc(e.target.value)}
                        className="w-full border-b border-zinc-200 py-2 outline-none text-zinc-900 bg-transparent focus:border-zinc-900 transition-colors resize-none h-20 placeholder:text-zinc-300 text-base"
                    />
                </div>

                {showCaloriesDefault && (
                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="text-xs font-bold text-zinc-500 uppercase">Calories</label>
                            <input 
                                type="number"
                                value={newCalories}
                                onChange={(e) => setNewCalories(parseInt(e.target.value))}
                                className="w-full border-b border-zinc-200 py-2 outline-none text-zinc-900 bg-transparent focus:border-zinc-900 transition-colors text-base"
                            />
                        </div>
                        <div>
                            <label className="text-xs font-bold text-zinc-500 uppercase">Protein (g)</label>
                            <input 
                                type="number"
                                value={newMacros.protein}
                                onChange={(e) => setNewMacros({...newMacros, protein: parseInt(e.target.value)})}
                                className="w-full border-b border-zinc-200 py-2 outline-none text-zinc-900 bg-transparent focus:border-zinc-900 transition-colors text-base"
                            />
                        </div>
                        <div>
                            <label className="text-xs font-bold text-zinc-500 uppercase">Carbs (g)</label>
                            <input 
                                type="number"
                                value={newMacros.carbs}
                                onChange={(e) => setNewMacros({...newMacros, carbs: parseInt(e.target.value)})}
                                className="w-full border-b border-zinc-200 py-2 outline-none text-zinc-900 bg-transparent focus:border-zinc-900 transition-colors text-base"
                            />
                        </div>
                        <div>
                            <label className="text-xs font-bold text-zinc-500 uppercase">Fats (g)</label>
                            <input 
                                type="number"
                                value={newMacros.fats}
                                onChange={(e) => setNewMacros({...newMacros, fats: parseInt(e.target.value)})}
                                className="w-full border-b border-zinc-200 py-2 outline-none text-zinc-900 bg-transparent focus:border-zinc-900 transition-colors text-base"
                            />
                        </div>
                    </div>
                )}

                <div className="flex gap-3 mt-6 mb-2">
                    <button 
                        onClick={handleDeleteEntry}
                        className="py-3.5 px-4 rounded-xl border border-red-100 text-red-500 font-medium hover:bg-red-50 transition-colors"
                    >
                        Delete
                    </button>
                    <button 
                        onClick={handleUpdateEntry}
                        disabled={!newName}
                        className="flex-1 py-3.5 rounded-xl bg-zinc-900 text-white font-bold hover:bg-zinc-800 disabled:opacity-50"
                    >
                        Save Changes
                    </button>
                </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default FoodLog;
