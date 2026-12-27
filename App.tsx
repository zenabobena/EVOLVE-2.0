
import React, { useState, useEffect } from 'react';
import Sidebar from './components/Sidebar';
import ScheduleView from './components/ScheduleView';
import AtomLibrary from './components/AtomLibrary';
import JournalView from './components/JournalView';
import ResearchHub from './components/ResearchHub';
import ShoppingList from './components/ShoppingList';
import FoodLog from './components/FoodLog';
import Dashboard from './components/Dashboard';
import { Atom, ScheduleEntry, JournalEntry, ShoppingItem, AtomCategory, UserSettings, ResearchItem } from './types';

// Mock Data for demonstration
const INITIAL_ATOMS: Atom[] = [
  { id: '1', name: 'Morning Coffee', category: AtomCategory.Drink, calories: 5 },
  { id: '2', name: 'Whey Protein', category: AtomCategory.Supplements, calories: 120, macros: {protein: 24, carbs: 3, fats: 1}, description: "Post workout shake" },
  { id: '3', name: 'Retinol', category: AtomCategory.Skincare, description: "Apply pea sized amount" },
  { id: '4', name: 'Gym Session', category: AtomCategory.Exercise, calories: -400, description: "Push Day" },
];

const DEFAULT_SETTINGS: UserSettings = {
  showFasting: true,
  showCalories: true,
  showWeightBMI: true,
  visibleCategories: Object.values(AtomCategory),
};

const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState('dashboard');
  
  // Helper to load from local storage safely
  const loadState = <T,>(key: string, defaultState: T): T => {
    try {
      const saved = localStorage.getItem(key);
      if (saved) return JSON.parse(saved);
    } catch (e) {
      console.error(`Failed to load ${key}`, e);
    }
    return defaultState;
  };

  // State with Persistence
  const [atoms, setAtoms] = useState<Atom[]>(() => loadState('evolve_atoms', INITIAL_ATOMS));
  const [schedule, setSchedule] = useState<ScheduleEntry[]>(() => loadState('evolve_schedule', []));
  const [journal, setJournal] = useState<JournalEntry[]>(() => loadState('evolve_journal', []));
  const [shoppingList, setShoppingList] = useState<ShoppingItem[]>(() => loadState('evolve_shopping', []));
  const [researchItems, setResearchItems] = useState<ResearchItem[]>(() => loadState('evolve_research', []));
  const [settings, setSettings] = useState<UserSettings>(() => loadState('evolve_settings', DEFAULT_SETTINGS));
  
  // Fasting Window (HH:mm)
  const [fastingStart, setFastingStart] = useState(() => loadState('evolve_fasting_start', "20:00")); 
  const [fastingEnd, setFastingEnd] = useState(() => loadState('evolve_fasting_end', "12:00"));   

  // Persistence Effects
  useEffect(() => { localStorage.setItem('evolve_atoms', JSON.stringify(atoms)); }, [atoms]);
  useEffect(() => { localStorage.setItem('evolve_schedule', JSON.stringify(schedule)); }, [schedule]);
  useEffect(() => { localStorage.setItem('evolve_journal', JSON.stringify(journal)); }, [journal]);
  useEffect(() => { localStorage.setItem('evolve_shopping', JSON.stringify(shoppingList)); }, [shoppingList]);
  useEffect(() => { localStorage.setItem('evolve_research', JSON.stringify(researchItems)); }, [researchItems]);
  useEffect(() => { localStorage.setItem('evolve_settings', JSON.stringify(settings)); }, [settings]);
  useEffect(() => { localStorage.setItem('evolve_fasting_start', JSON.stringify(fastingStart)); }, [fastingStart]);
  useEffect(() => { localStorage.setItem('evolve_fasting_end', JSON.stringify(fastingEnd)); }, [fastingEnd]);

  const addAtom = (atom: Atom) => {
    setAtoms([...atoms, atom]);
  };

  const updateAtom = (updatedAtom: Atom) => {
    setAtoms(prev => prev.map(a => a.id === updatedAtom.id ? updatedAtom : a));
  };

  const scheduleAtom = (atomId: string, time: string, date?: string) => {
    // Add a random suffix to ID to ensure uniqueness when bulk adding rapidly
    const uniqueId = `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    
    const newEntry: ScheduleEntry = {
      id: uniqueId,
      atomId,
      time,
      completed: false,
      date: date || new Date().toISOString().split('T')[0]
    };
    
    setSchedule(prev => [...prev, newEntry]);
    
    // Only switch tab if we are scheduling for today and not in specific views
    const isToday = !date || date === new Date().toISOString().split('T')[0];
    if (isToday && activeTab !== 'food' && activeTab !== 'schedule' && activeTab !== 'atoms') {
       setActiveTab('schedule');
    }
  };

  const updateScheduleEntry = (id: string, updates: Partial<ScheduleEntry>) => {
    setSchedule(prev => prev.map(s => s.id === id ? { ...s, ...updates } : s));
  };

  const deleteScheduleEntry = (id: string) => {
    setSchedule(prev => prev.filter(s => s.id !== id));
  };

  const toggleScheduleEntry = (id: string) => {
    setSchedule(schedule.map(s => s.id === id ? { ...s, completed: !s.completed } : s));
  };

  const addJournalEntry = (entry: JournalEntry) => {
    setJournal([...journal, entry]);
  };

  const addShoppingItem = (name: string) => {
    setShoppingList([...shoppingList, { id: Date.now().toString(), name, completed: false }]);
  };

  const toggleShoppingItem = (id: string) => {
    setShoppingList(shoppingList.map(i => i.id === id ? { ...i, completed: !i.completed } : i));
  };

  const addResearchItem = (item: ResearchItem) => {
    setResearchItems([item, ...researchItems]);
  };

  const deleteResearchItem = (id: string) => {
    setResearchItems(prev => prev.filter(i => i.id !== id));
  };

  return (
    <div className="flex flex-col-reverse md:flex-row h-screen h-[100dvh] w-screen bg-zinc-50 text-zinc-900 overflow-hidden">
      <Sidebar activeTab={activeTab} setActiveTab={setActiveTab} />
      
      <main className="flex-1 overflow-hidden relative h-full">
        {activeTab === 'dashboard' && (
          <Dashboard 
            settings={settings}
            updateSettings={setSettings}
            schedule={schedule}
            journal={journal}
            atoms={atoms}
          />
        )}

        {activeTab === 'schedule' && (
          <ScheduleView 
            entries={schedule} 
            atoms={atoms}
            fastingStart={fastingStart}
            fastingEnd={fastingEnd}
            setFastingWindow={(s, e) => { setFastingStart(s); setFastingEnd(e); }}
            toggleEntry={toggleScheduleEntry}
            showFasting={settings.showFasting}
            addAtom={addAtom}
            scheduleAtom={scheduleAtom}
          />
        )}

        {activeTab === 'food' && (
          <FoodLog
            schedule={schedule}
            atoms={atoms}
            logFood={scheduleAtom}
            addAtom={addAtom}
            updateAtom={updateAtom}
            updateScheduleEntry={updateScheduleEntry}
            deleteScheduleEntry={deleteScheduleEntry}
            showCaloriesDefault={settings.showCalories}
          />
        )}
        
        {activeTab === 'atoms' && (
          <AtomLibrary 
            atoms={atoms} 
            addAtom={addAtom} 
            scheduleAtom={scheduleAtom}
            visibleCategories={settings.visibleCategories}
          />
        )}
        
        {activeTab === 'journal' && (
          <JournalView 
            entries={journal} 
            schedule={schedule}
            atoms={atoms}
            addEntry={addJournalEntry}
            showWeight={settings.showWeightBMI}
          />
        )}
        
        {activeTab === 'research' && (
          <ResearchHub 
            savedItems={researchItems}
            onSave={addResearchItem}
            onDelete={deleteResearchItem}
          />
        )}
        
        {activeTab === 'shopping' && (
          <ShoppingList 
            items={shoppingList} 
            addItem={addShoppingItem} 
            toggleItem={toggleShoppingItem} 
          />
        )}
      </main>
    </div>
  );
};

export default App;
