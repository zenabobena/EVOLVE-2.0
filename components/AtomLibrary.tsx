
import React, { useState } from 'react';
import { Atom, AtomCategory } from '../types';
import { analyzeAtomImage } from '../services/geminiService';

interface AtomLibraryProps {
  atoms: Atom[];
  addAtom: (atom: Atom) => void;
  scheduleAtom: (atomId: string, time: string, date?: string) => void;
  visibleCategories: AtomCategory[];
}

const AtomLibrary: React.FC<AtomLibraryProps> = ({ atoms, addAtom, scheduleAtom, visibleCategories }) => {
  const [isCreating, setIsCreating] = useState(false);
  const [filter, setFilter] = useState<string>('All');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  
  // Selection Mode State
  const [isSelectionMode, setIsSelectionMode] = useState(false);
  const [selectedAtomIds, setSelectedAtomIds] = useState<Set<string>>(new Set());
  const [isBulkScheduling, setIsBulkScheduling] = useState(false);
  
  // Form State
  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState<AtomCategory>(AtomCategory.Task);
  const [newImage, setNewImage] = useState<string>('');
  const [newDesc, setNewDesc] = useState('');
  const [newCalories, setNewCalories] = useState<number | ''>('');
  
  // Schedule Modal State (Single & Bulk)
  const [selectedAtom, setSelectedAtom] = useState<Atom | null>(null);
  const [scheduleTime, setScheduleTime] = useState('');
  const [scheduleDate, setScheduleDate] = useState(new Date().toISOString().split('T')[0]);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = async () => {
        const base64 = reader.result as string;
        setNewImage(base64);
        
        // Auto-analyze
        setIsAnalyzing(true);
        try {
           // Strip prefix for API
           const rawBase64 = base64.split(',')[1];
           const data = await analyzeAtomImage(rawBase64);
           if (data.name) setNewName(data.name);
           if (data.description) setNewDesc(data.description);
           if (data.calories) setNewCalories(data.calories);
           // Simple heuristic for category
           if (data.calories > 0) setNewCategory(AtomCategory.Food);
        } catch (err) {
            console.error(err);
        } finally {
            setIsAnalyzing(false);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const handleCreate = () => {
    if (!newName) return;
    const atom: Atom = {
      id: Date.now().toString(),
      name: newName,
      category: newCategory,
      image: newImage,
      description: newDesc,
      calories: typeof newCalories === 'number' ? newCalories : undefined,
    };
    addAtom(atom);
    setIsCreating(false);
    // Reset form
    setNewName('');
    setNewImage('');
    setNewDesc('');
    setNewCalories('');
  };

  const toggleSelection = (id: string) => {
    const newSelected = new Set(selectedAtomIds);
    if (newSelected.has(id)) {
      newSelected.delete(id);
    } else {
      newSelected.add(id);
    }
    setSelectedAtomIds(newSelected);
  };

  const handleBulkSchedule = () => {
    if (!scheduleTime) return;
    
    selectedAtomIds.forEach(id => {
      scheduleAtom(id, scheduleTime, scheduleDate);
    });

    // Reset
    setIsBulkScheduling(false);
    setIsSelectionMode(false);
    setSelectedAtomIds(new Set());
    setScheduleTime('');
    setScheduleDate(new Date().toISOString().split('T')[0]);
    alert(`Scheduled ${selectedAtomIds.size} atoms!`);
  };

  const categories = ['All', ...visibleCategories];

  return (
    <div className="h-full bg-zinc-50 flex flex-col p-4 md:p-6 pb-24 md:pb-6 overflow-hidden relative">
       <header className="flex justify-between items-center mb-6 shrink-0">
        <h2 className="text-2xl font-bold text-zinc-900">Library</h2>
        
        <div className="flex gap-2">
            {!isSelectionMode ? (
                <>
                    <button 
                        onClick={() => setIsSelectionMode(true)}
                        className="bg-white text-zinc-600 border border-zinc-200 hover:bg-zinc-50 px-3 py-2 rounded-lg transition-colors font-medium text-sm"
                    >
                        Select
                    </button>
                    <button 
                        onClick={() => setIsCreating(true)}
                        className="bg-zinc-900 hover:bg-zinc-800 text-white px-4 py-2 rounded-lg transition-colors font-medium flex items-center gap-2 shadow-sm text-sm md:text-base"
                    >
                        <span>+</span> <span className="hidden md:inline">Create</span>
                    </button>
                </>
            ) : (
                <button 
                    onClick={() => {
                        setIsSelectionMode(false);
                        setSelectedAtomIds(new Set());
                    }}
                    className="bg-zinc-100 text-zinc-600 hover:bg-zinc-200 px-4 py-2 rounded-lg transition-colors font-medium text-sm"
                >
                    Cancel Selection
                </button>
            )}
        </div>
      </header>

      {/* Categories */}
      <div className="flex gap-2 overflow-x-auto pb-4 mb-2 no-scrollbar shrink-0">
        {categories.map(cat => (
          <button
            key={cat}
            onClick={() => setFilter(cat)}
            className={`px-3 py-1.5 rounded-full text-sm whitespace-nowrap transition-colors border ${
              filter === cat 
                ? 'bg-zinc-900 text-white border-zinc-900 font-medium' 
                : 'bg-white text-zinc-600 border-zinc-200 hover:bg-zinc-100'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Grid - Adjusted for better mobile display */}
      <div className="flex-1 overflow-y-auto pb-24">
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 md:gap-4">
          {atoms
            .filter(a => !a.isHidden) // Filter out manual entries
            .filter(a => visibleCategories.includes(a.category)) // Enforce visibility setting first
            .filter(a => filter === 'All' || a.category === filter)
            .map(atom => {
                const isSelected = selectedAtomIds.has(atom.id);
                return (
                    <div 
                        key={atom.id}
                        onClick={() => {
                            if (isSelectionMode) {
                                toggleSelection(atom.id);
                            } else {
                                setSelectedAtom(atom);
                            }
                        }}
                        className={`
                            bg-white border rounded-xl overflow-hidden transition-all cursor-pointer group shadow-sm flex flex-col h-auto relative
                            ${isSelected 
                                ? 'border-zinc-900 ring-2 ring-zinc-900 ring-offset-2' 
                                : 'border-zinc-200 hover:border-zinc-400 hover:shadow-md'
                            }
                        `}
                    >
                        {/* Selection Checkbox Overlay */}
                        {isSelectionMode && (
                            <div className="absolute top-2 left-2 z-20">
                                <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center bg-white transition-colors ${isSelected ? 'border-zinc-900 bg-zinc-900 text-white' : 'border-zinc-300'}`}>
                                    {isSelected && <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>}
                                </div>
                            </div>
                        )}

                        {/* Image Section */}
                        <div className="aspect-[4/3] bg-zinc-100 relative border-b border-zinc-100 shrink-0">
                        {atom.image ? (
                            <img src={atom.image} alt={atom.name} className={`w-full h-full object-cover transition-opacity ${isSelected ? 'opacity-80' : ''}`} />
                        ) : (
                            <div className="w-full h-full flex items-center justify-center text-4xl bg-zinc-100 text-zinc-300 select-none">
                            {atom.category === AtomCategory.Food ? '🍎' : 
                            atom.category === AtomCategory.Exercise ? '💪' : 
                            atom.category === AtomCategory.Medication ? '💊' : '⚛️'}
                            </div>
                        )}
                        <div className="absolute top-2 right-2 bg-white/90 text-[10px] px-2 py-1 rounded-md backdrop-blur-sm text-zinc-800 shadow-sm border border-zinc-200 font-bold uppercase tracking-wider z-10">
                            {atom.category}
                        </div>
                        </div>
                        
                        {/* Text Section */}
                        <div className="p-3 bg-white flex flex-col gap-1">
                        <div className="font-bold text-zinc-900 text-sm leading-tight line-clamp-2">
                            {atom.name || 'Unnamed Atom'}
                        </div>
                        
                        {atom.calories && (
                            <div className="text-xs text-orange-600 font-bold">
                            {atom.calories} kcal
                            </div>
                        )}
                        
                        {atom.description && (
                            <div className="text-xs text-zinc-500 line-clamp-2 mt-0.5 leading-snug">
                            {atom.description}
                            </div>
                        )}
                        </div>
                    </div>
                );
            })}
        </div>

        {atoms.filter(a => !a.isHidden && visibleCategories.includes(a.category)).length === 0 && (
          <div className="text-center text-zinc-400 py-10">
            No atoms found. Try creating one or enabling more categories.
          </div>
        )}
      </div>

      {/* Bulk Action Bar - Floating Bottom */}
      {isSelectionMode && selectedAtomIds.size > 0 && (
         <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-30 w-full max-w-sm px-4 animate-in slide-in-from-bottom-4">
             <button 
                onClick={() => setIsBulkScheduling(true)}
                className="w-full bg-zinc-900 text-white shadow-xl py-3 rounded-xl font-bold flex items-center justify-center gap-2 hover:bg-zinc-800 transition-colors"
             >
                 <span>Schedule {selectedAtomIds.size} Items</span>
                 <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>
             </button>
         </div>
      )}

      {/* Create Modal - Mobile Optimized */}
      {isCreating && (
        <div className="fixed inset-0 bg-black/20 backdrop-blur-sm flex items-end md:items-center justify-center z-50 p-0 md:p-4">
          <div className="bg-white border-t md:border border-zinc-200 rounded-t-2xl md:rounded-2xl p-6 w-full max-w-md max-h-[85vh] overflow-y-auto shadow-xl animate-in slide-in-from-bottom-5 md:slide-in-from-bottom-0 md:zoom-in-95">
             <div className="flex justify-between items-center mb-4">
                <h3 className="text-xl font-bold text-zinc-900">Create New Atom</h3>
                <button onClick={() => setIsCreating(false)} className="p-2 -mr-2 text-zinc-400 hover:text-zinc-700">✕</button>
             </div>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm text-zinc-600 mb-1 font-medium">Atom Name</label>
                <input 
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="w-full bg-zinc-50 border border-zinc-200 rounded-lg p-3 focus:border-zinc-400 outline-none text-zinc-900 text-base"
                  placeholder="e.g., Morning Jog, Vitamin C"
                />
              </div>

              <div>
                <label className="block text-sm text-zinc-600 mb-1 font-medium">Category</label>
                <select 
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value as AtomCategory)}
                  className="w-full bg-zinc-50 border border-zinc-200 rounded-lg p-3 outline-none text-zinc-900 text-base"
                >
                  {visibleCategories.map(c => <option key={c} value={c}>{c}</option>)}
                  {!visibleCategories.includes(newCategory) && <option value={newCategory}>{newCategory} (Hidden)</option>}
                </select>
              </div>

              <div>
                <label className="block text-sm text-zinc-600 mb-1 font-medium">Reference Image (AI Analyzed)</label>
                <input 
                  type="file" 
                  accept="image/*"
                  onChange={handleImageUpload}
                  className="w-full text-sm text-zinc-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-zinc-100 file:text-zinc-700 hover:file:bg-zinc-200"
                />
                {isAnalyzing && <p className="text-xs text-blue-500 mt-2 animate-pulse">Analyzing image with Gemini...</p>}
                {newImage && !isAnalyzing && (
                  <img src={newImage} alt="Preview" className="mt-2 h-20 rounded object-cover border border-zinc-200" />
                )}
              </div>

              {(newCategory === AtomCategory.Food || newCategory === AtomCategory.Drink) && (
                 <div>
                    <label className="block text-sm text-zinc-600 mb-1 font-medium">Calories</label>
                    <input 
                      type="number"
                      value={newCalories}
                      onChange={(e) => setNewCalories(parseInt(e.target.value))}
                      className="w-full bg-zinc-50 border border-zinc-200 rounded-lg p-3 outline-none text-zinc-900 text-base"
                      placeholder="0"
                    />
                 </div>
              )}

              <div>
                <label className="block text-sm text-zinc-600 mb-1 font-medium">Description/Notes</label>
                <textarea 
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  className="w-full bg-zinc-50 border border-zinc-200 rounded-lg p-3 outline-none h-24 text-zinc-900 text-base resize-none"
                  placeholder="Ingredients, dosage, or details..."
                />
              </div>

              <div className="flex gap-3 mt-6">
                <button 
                  onClick={handleCreate}
                  disabled={isAnalyzing || !newName}
                  className="w-full py-3.5 rounded-lg bg-zinc-900 text-white font-bold hover:bg-zinc-800 transition-opacity disabled:opacity-50"
                >
                  Create Atom
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Bulk Schedule Modal */}
      {isBulkScheduling && (
        <div className="fixed inset-0 bg-black/20 backdrop-blur-sm flex items-end md:items-center justify-center z-50 p-0 md:p-4">
             <div className="bg-white border-t md:border border-zinc-200 rounded-t-2xl md:rounded-2xl p-6 w-full max-w-sm shadow-xl animate-in slide-in-from-bottom-5 md:slide-in-from-bottom-0 md:zoom-in-95">
                <div className="flex justify-between items-start mb-4">
                    <div>
                        <h3 className="text-xl font-bold mb-1 text-zinc-900">Schedule {selectedAtomIds.size} Items</h3>
                        <p className="text-zinc-500 text-sm">Select date and time for all items.</p>
                    </div>
                    <button onClick={() => setIsBulkScheduling(false)} className="p-2 -mr-2 -mt-2 text-zinc-400 hover:text-zinc-700">✕</button>
                </div>
                
                <div className="space-y-4">
                     <div>
                        <label className="block text-xs font-bold text-zinc-500 uppercase tracking-wider mb-1.5">Date</label>
                        <input 
                            type="date" 
                            value={scheduleDate}
                            onChange={(e) => setScheduleDate(e.target.value)}
                            className="w-full bg-zinc-50 border border-zinc-200 rounded-lg p-3 text-zinc-900 outline-none focus:border-zinc-400 text-base"
                        />
                    </div>
                    
                    <div>
                        <label className="block text-xs font-bold text-zinc-500 uppercase tracking-wider mb-1.5">Time</label>
                        <input 
                            type="time" 
                            value={scheduleTime}
                            onChange={(e) => setScheduleTime(e.target.value)}
                            className="w-full bg-zinc-50 border border-zinc-200 rounded-lg p-3 text-center text-zinc-900 outline-none focus:border-zinc-400 text-lg font-medium"
                        />
                    </div>

                    <div className="pt-2">
                        <button 
                        disabled={!scheduleTime || !scheduleDate}
                        onClick={handleBulkSchedule}
                        className="w-full py-3.5 bg-zinc-900 text-white rounded-lg hover:bg-zinc-800 disabled:opacity-50 font-bold"
                        >
                        Confirm Schedule
                        </button>
                    </div>
                </div>
            </div>
        </div>
      )}

      {/* Single Schedule Modal */}
      {selectedAtom && (
        <div className="fixed inset-0 bg-black/20 backdrop-blur-sm flex items-end md:items-center justify-center z-50 p-0 md:p-4">
          <div className="bg-white border-t md:border border-zinc-200 rounded-t-2xl md:rounded-2xl p-6 w-full max-w-sm shadow-xl animate-in slide-in-from-bottom-5 md:slide-in-from-bottom-0 md:zoom-in-95">
             <div className="flex justify-between items-start mb-4">
                 <div>
                    <h3 className="text-xl font-bold mb-1 text-zinc-900">Schedule Atom</h3>
                    <p className="text-zinc-500 text-sm font-medium">{selectedAtom.name}</p>
                 </div>
                 <button onClick={() => setSelectedAtom(null)} className="p-2 -mr-2 -mt-2 text-zinc-400 hover:text-zinc-700">✕</button>
             </div>
            
            <div className="space-y-4">
              <button 
                onClick={() => {
                  const now = new Date();
                  const timeStr = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`;
                  scheduleAtom(selectedAtom.id, timeStr);
                  setSelectedAtom(null);
                }}
                className="w-full py-3.5 bg-zinc-100 text-zinc-900 border border-zinc-200 rounded-lg hover:bg-zinc-200 transition-colors font-medium text-sm"
              >
                Schedule Now ({new Date().toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})})
              </button>

              <div className="relative py-2">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-zinc-200"></div>
                </div>
                <div className="relative flex justify-center text-xs">
                  <span className="px-2 bg-white text-zinc-400 font-medium uppercase">Or pick time</span>
                </div>
              </div>

               <input 
                  type="date" 
                  value={scheduleDate}
                  onChange={(e) => setScheduleDate(e.target.value)}
                  className="w-full bg-zinc-50 border border-zinc-200 rounded-lg p-3 text-zinc-900 outline-none focus:border-zinc-400 text-base mb-2"
                />

              <input 
                type="time" 
                value={scheduleTime}
                onChange={(e) => setScheduleTime(e.target.value)}
                className="w-full bg-zinc-50 border border-zinc-200 rounded-lg p-3 text-center text-zinc-900 outline-none focus:border-zinc-400 text-lg font-medium"
              />

              <div className="pt-2">
                <button 
                  disabled={!scheduleTime}
                  onClick={() => {
                    scheduleAtom(selectedAtom.id, scheduleTime, scheduleDate);
                    setSelectedAtom(null);
                    setScheduleTime('');
                    setScheduleDate(new Date().toISOString().split('T')[0]);
                  }}
                  className="w-full py-3.5 bg-zinc-900 text-white rounded-lg hover:bg-zinc-800 disabled:opacity-50 font-bold"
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

export default AtomLibrary;
