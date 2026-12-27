
import React, { useState } from 'react';
import { ShoppingItem } from '../types';

interface ShoppingListProps {
  items: ShoppingItem[];
  addItem: (name: string) => void;
  toggleItem: (id: string) => void;
}

const ShoppingList: React.FC<ShoppingListProps> = ({ items, addItem, toggleItem }) => {
  const [newItem, setNewItem] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (newItem.trim()) {
      addItem(newItem);
      setNewItem('');
    }
  };

  return (
    <div className="h-full bg-zinc-50 p-4 md:p-6 flex flex-col pb-24 md:pb-6">
      <h2 className="text-2xl font-bold text-zinc-900 mb-6">Shopping List</h2>
      
      <form onSubmit={handleSubmit} className="mb-6 flex gap-2">
        <input 
          type="text" 
          value={newItem}
          onChange={(e) => setNewItem(e.target.value)}
          placeholder="Add item (e.g., Whey Protein)"
          className="flex-1 bg-white border border-zinc-200 rounded-xl p-3 text-zinc-900 outline-none focus:border-zinc-400 shadow-sm"
        />
        <button type="submit" className="bg-zinc-900 px-6 rounded-xl font-bold text-white hover:bg-zinc-800 shadow-sm transition-colors">
          Add
        </button>
      </form>

      <div className="space-y-2 overflow-y-auto">
        {items.map(item => (
          <div 
            key={item.id}
            onClick={() => toggleItem(item.id)}
            className={`
              flex items-center gap-4 p-4 rounded-xl border cursor-pointer transition-all shadow-sm
              ${item.completed 
                ? 'bg-zinc-100 border-zinc-200 text-zinc-400 line-through' 
                : 'bg-white border-zinc-200 text-zinc-900 hover:border-zinc-400 hover:shadow-md'}
            `}
          >
            <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center ${item.completed ? 'border-zinc-300' : 'border-zinc-900'}`}>
              {item.completed && <div className="w-3 h-3 rounded-full bg-zinc-400" />}
            </div>
            <span className="text-lg font-medium">{item.name}</span>
          </div>
        ))}
        {items.length === 0 && (
          <div className="text-center text-zinc-400 mt-10">
            List is empty. Great job!
          </div>
        )}
      </div>
    </div>
  );
};

export default ShoppingList;
