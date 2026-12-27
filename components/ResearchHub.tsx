
import React, { useState } from 'react';
import { ResearchType, Verdict, ResearchItem } from '../types';
import { analyzeClaim, analyzeVideoResearch, transcribeAudio, analyzeImageResearch } from '../services/geminiService';

interface ResearchHubProps {
  savedItems: ResearchItem[];
  onSave: (item: ResearchItem) => void;
  onDelete: (id: string) => void;
}

const ResearchHub: React.FC<ResearchHubProps> = ({ savedItems, onSave, onDelete }) => {
  // Native Research State
  const [activeTab, setActiveTab] = useState<'new' | 'saved'>('new');
  const [activeType, setActiveType] = useState<ResearchType>(ResearchType.Text);
  const [title, setTitle] = useState('');
  const [inputText, setInputText] = useState('');
  const [fileBase64, setFileBase64] = useState<string>('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [deepThink, setDeepThink] = useState(false);
  
  const [result, setResult] = useState<{
    title?: string;
    text: string;
    verdict: Verdict;
    sources?: string[];
    originalContent: string;
    type: ResearchType;
  } | null>(null);

  // Results Accordion State
  const [isResultExpanded, setIsResultExpanded] = useState(true);
  const [expandedSavedItemId, setExpandedSavedItemId] = useState<string | null>(null);

  // Feedback State
  const [isFeedbackOpen, setIsFeedbackOpen] = useState(false);
  const [feedbackText, setFeedbackText] = useState('');

  // Disclaimer State
  const [isDisclaimerExpanded, setIsDisclaimerExpanded] = useState(false);

  // Audio Recording State
  const [isRecording, setIsRecording] = useState(false);
  const [mediaRecorder, setMediaRecorder] = useState<MediaRecorder | null>(null);

  const RESEARCH_MODES = [
    { id: ResearchType.Text, label: 'Analyze Text', icon: '📝' },
    { id: ResearchType.Image, label: 'Analyze Image', icon: '📸' },
    { id: ResearchType.Video, label: 'Analyze Video', icon: '🎥' },
    { id: ResearchType.Audio, label: 'Analyze Audio', icon: '🎤' },
  ];

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => setFileBase64(reader.result as string);
      reader.readAsDataURL(file);
    }
  };

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      const chunks: BlobPart[] = [];
      
      recorder.ondataavailable = (e) => chunks.push(e.data);
      recorder.onstop = () => {
        const blob = new Blob(chunks, { type: 'audio/mp3' });
        const reader = new FileReader();
        reader.onloadend = () => {
             const base64 = reader.result as string;
             setFileBase64(base64);
             handleAnalysis(base64);
        };
        reader.readAsDataURL(blob);
      };
      
      recorder.start();
      setMediaRecorder(recorder);
      setIsRecording(true);
    } catch (err) {
      console.error("Mic error", err);
      alert("Microphone access denied or not available.");
    }
  };

  const stopRecording = () => {
    if (mediaRecorder) {
      mediaRecorder.stop();
      setIsRecording(false);
    }
  };

  const handleAnalysis = async (overrideBase64?: string) => {
    setIsProcessing(true);
    setResult(null);
    
    const queryText = inputText;
    const currentTitle = title;
    
    setInputText('');
    setTitle('');

    try {
      const base64ToUse = overrideBase64 || fileBase64;
      let analysisText = '';
      let sources: string[] = [];
      let originalContent = '';

      if (activeType === ResearchType.Text) {
        originalContent = queryText;
        const res = await analyzeClaim(queryText, deepThink);
        analysisText = res.text;
        sources = res.sources;
      } else if (activeType === ResearchType.Video) {
        originalContent = base64ToUse; 
        const raw = base64ToUse.split(',')[1];
        analysisText = await analyzeVideoResearch(raw, queryText || "Check facts in this video");
      } else if (activeType === ResearchType.Audio) {
        originalContent = base64ToUse;
        const raw = base64ToUse.split(',')[1];
        const transcription = await transcribeAudio(raw);
        const res = await analyzeClaim(transcription, deepThink);
        analysisText = `TRANSCRIPTION:\n${transcription}\n\nANALYSIS:\n${res.text}`;
        sources = res.sources;
      } else if (activeType === ResearchType.Image) {
         originalContent = base64ToUse;
         const raw = base64ToUse.split(',')[1];
         analysisText = await analyzeImageResearch(raw, queryText || "Check facts in this image");
      }

      let verdict = Verdict.MIXED;
      const lower = analysisText.toLowerCase();
      
      if (lower.includes('mixed') || lower.includes('partially') || lower.includes('nuanced') || lower.includes('complex')) {
        verdict = Verdict.MIXED;
      } 
      else if (lower.includes('false') || lower.includes('incorrect') || lower.includes('myth') || lower.includes('debunked') || lower.includes('fake') || lower.includes('hoax')) {
        verdict = Verdict.FALSE;
      } 
      else if (lower.includes('fact') || lower.includes('true') || lower.includes('accurate') || lower.includes('verified') || lower.includes('correct')) {
        verdict = Verdict.FACT;
      }

      setResult({
        title: currentTitle,
        text: analysisText,
        verdict,
        sources,
        originalContent,
        type: activeType
      });
      setIsResultExpanded(true); 

    } catch (error) {
      console.error(error);
      alert("Analysis failed. Please try again.");
    } finally {
      setIsProcessing(false);
    }
  };

  const handleSaveResult = () => {
    if (!result) return;
    
    const newItem: ResearchItem = {
      id: Date.now().toString(),
      type: result.type,
      content: result.originalContent,
      verdict: result.verdict,
      analysis: result.text,
      sources: result.sources || [],
      timestamp: Date.now(),
      title: result.title || `Research ${new Date().toLocaleDateString()}`
    };

    onSave(newItem);
    alert('Research saved successfully!');
    setActiveTab('saved'); 
    setResult(null); 
    setFileBase64(''); 
  };

  const submitFeedback = () => {
    alert("Thanks for your feedback! We will review this result.");
    setFeedbackText('');
    setIsFeedbackOpen(false);
  };

  return (
    <div className="h-full bg-zinc-50 flex flex-col overflow-hidden relative">
      <div className="p-4 md:p-6 pb-0 flex-none z-10">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 mb-4">
            <div>
                <h2 className="text-2xl md:text-3xl font-bold text-zinc-900 mb-1 flex items-center gap-2">
                Fact Fundi
                </h2>
                <p className="text-sm md:text-base text-zinc-500">Verify social media trends and health claims with Gemini.</p>
            </div>
            
            <div className="flex bg-zinc-200 p-1 rounded-lg shrink-0">
                <button 
                    onClick={() => setActiveTab('new')}
                    className={`px-3 py-1.5 rounded-md text-xs font-bold transition-all ${activeTab === 'new' ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-500 hover:text-zinc-700'}`}
                >
                    New
                </button>
                <button 
                    onClick={() => setActiveTab('saved')}
                    className={`px-3 py-1.5 rounded-md text-xs font-bold transition-all ${activeTab === 'saved' ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-500 hover:text-zinc-700'}`}
                >
                    History
                </button>
            </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-4 md:px-6 pb-24 md:pb-6">
            {activeTab === 'new' && (
                <div className="bg-zinc-100 border border-zinc-200 rounded-lg mb-6 overflow-hidden transition-all">
                    <button 
                        type="button"
                        onClick={() => setIsDisclaimerExpanded(!isDisclaimerExpanded)}
                        className="w-full flex items-center justify-between p-3 text-left hover:bg-zinc-200/50 transition-colors select-none"
                    >
                        <div className="flex items-center gap-2">
                            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-zinc-500">
                                <circle cx="12" cy="12" r="10"></circle>
                                <line x1="12" y1="16" x2="12" y2="12"></line>
                                <line x1="12" y1="8" x2="12.01" y2="8"></line>
                            </svg>
                            <span className="text-xs font-bold text-zinc-700">Medical Disclaimer</span>
                        </div>
                        <svg 
                            xmlns="http://www.w3.org/2000/svg" 
                            width="16" 
                            height="16" 
                            viewBox="0 0 24 24" 
                            fill="none" 
                            stroke="currentColor" 
                            strokeWidth="2" 
                            strokeLinecap="round" 
                            strokeLinejoin="round" 
                            className={`text-zinc-400 transition-transform duration-200 ${isDisclaimerExpanded ? 'rotate-180' : ''}`}
                        >
                            <polyline points="6 9 12 15 18 9"></polyline>
                        </svg>
                    </button>
                    
                    {isDisclaimerExpanded && (
                        <div className="px-4 pb-4 pt-0 text-xs text-zinc-500 leading-relaxed animate-in slide-in-from-top-2 fade-in">
                            The insights and analysis provided by Fact Fundi are generated by AI for informational and educational purposes only. This content is not intended to be a substitute for professional medical advice, diagnosis, or treatment. Always seek the advice of your physician or other qualified health provider with any questions you may have regarding a medical condition, diet, or supplement regimen. Never disregard professional medical advice or delay in seeking it because of something you have read on this application. Reliance on any information provided here is solely at your own risk.
                        </div>
                    )}
                </div>
            )}

            {/* SAVED ITEMS VIEW */}
            {activeTab === 'saved' && (
                <div className="space-y-4">
                    {savedItems.length === 0 && (
                        <div className="text-center py-12 bg-white rounded-2xl border border-zinc-200 text-zinc-400">
                            <div className="text-4xl mb-3">🗄️</div>
                            <p>No saved research yet.</p>
                            <button onClick={() => setActiveTab('new')} className="text-blue-500 hover:underline mt-2 text-sm font-medium">Start a new analysis</button>
                        </div>
                    )}

                    {savedItems.map((item) => (
                        <div key={item.id} className="bg-white rounded-2xl border border-zinc-200 shadow-sm overflow-hidden">
                            <button 
                                onClick={() => setExpandedSavedItemId(expandedSavedItemId === item.id ? null : item.id)}
                                className="w-full flex items-center justify-between p-4 text-left hover:bg-zinc-50 transition-colors"
                            >
                                <div className="flex items-center gap-3 overflow-hidden">
                                    <div className={`px-2 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider shrink-0 ${
                                    item.verdict === Verdict.FACT ? 'bg-green-100 text-green-700' :
                                    item.verdict === Verdict.FALSE ? 'bg-red-100 text-red-700' :
                                    'bg-yellow-100 text-yellow-700'
                                    }`}>
                                    {item.verdict}
                                    </div>
                                    <div className="flex flex-col min-w-0">
                                        <span className="font-bold text-zinc-900 truncate text-sm md:text-base">{item.title || 'Untitled Research'}</span>
                                        <span className="text-[10px] text-zinc-400">{new Date(item.timestamp).toLocaleDateString()} • {item.type}</span>
                                    </div>
                                </div>
                                <div className="flex items-center gap-2">
                                    <svg 
                                        xmlns="http://www.w3.org/2000/svg" 
                                        width="16" 
                                        height="16" 
                                        viewBox="0 0 24 24" 
                                        fill="none" 
                                        stroke="currentColor" 
                                        strokeWidth="2" 
                                        strokeLinecap="round" 
                                        strokeLinejoin="round" 
                                        className={`text-zinc-400 transition-transform duration-200 ${expandedSavedItemId === item.id ? 'rotate-180' : ''}`}
                                    >
                                        <polyline points="6 9 12 15 18 9"></polyline>
                                    </svg>
                                </div>
                            </button>
                            
                            {expandedSavedItemId === item.id && (
                                <div className="px-4 pb-4 pt-0 border-t border-zinc-100 bg-zinc-50/50">
                                    <div className="py-4 prose prose-sm prose-zinc max-w-none text-zinc-700 whitespace-pre-wrap">
                                        {item.analysis}
                                    </div>
                                    
                                    <div className="mb-4 bg-white p-3 rounded-lg border border-zinc-200">
                                        <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider mb-2">Original Input</p>
                                        {item.type === ResearchType.Text ? (
                                            <p className="text-xs text-zinc-600 italic">"{item.content}"</p>
                                        ) : item.type === ResearchType.Image ? (
                                            <img src={item.content} alt="Original" className="h-32 rounded object-contain bg-black/5" />
                                        ) : item.type === ResearchType.Video ? (
                                            <div className="text-xs text-zinc-500">Video content analyzed.</div>
                                        ) : (
                                            <div className="text-xs text-zinc-500">Audio content analyzed.</div>
                                        )}
                                    </div>

                                    <div className="flex justify-between items-center pt-2 border-t border-zinc-200">
                                        <div className="flex gap-2 text-xs text-zinc-500">
                                            {item.sources.length} sources found
                                        </div>
                                        <button 
                                            onClick={() => {
                                                if(window.confirm('Delete this saved research?')) {
                                                    onDelete(item.id);
                                                }
                                            }}
                                            className="text-xs text-red-500 hover:bg-red-50 px-3 py-1.5 rounded-md transition-colors font-medium flex items-center gap-1"
                                        >
                                            <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
                                            Delete
                                        </button>
                                    </div>
                                </div>
                            )}
                        </div>
                    ))}
                </div>
            )}

            {/* NEW RESEARCH VIEW */}
            {activeTab === 'new' && (
                <>
                    {/* Tabs - Fixed Grid Layout */}
                    <div className="bg-white p-1 rounded-xl border border-zinc-200 mb-6 grid grid-cols-2 md:grid-cols-4 gap-1 shadow-sm">
                        {RESEARCH_MODES.map((mode) => (
                        <button
                            key={mode.id}
                            onClick={() => { setActiveType(mode.id); setResult(null); setFileBase64(''); setInputText(''); setTitle(''); }}
                            className={`py-3 px-2 rounded-lg text-xs md:text-sm font-medium transition-all flex items-center justify-center gap-2 ${
                            activeType === mode.id 
                                ? 'bg-zinc-900 text-white shadow-sm' 
                                : 'text-zinc-500 hover:bg-zinc-50 hover:text-zinc-900'
                            }`}
                        >
                            <span className="text-lg">{mode.icon}</span>
                            <span>{mode.label}</span>
                        </button>
                        ))}
                    </div>

                    {/* Input Section */}
                    <div className="bg-white rounded-2xl p-4 md:p-6 border border-zinc-200 shadow-sm mb-6">
                        
                        <div className="mb-4">
                            <label className="block text-sm text-zinc-600 mb-1 font-medium">Research Title <span className="text-zinc-400 font-normal">(Optional)</span></label>
                            <input
                                type="text"
                                value={title}
                                onChange={(e) => setTitle(e.target.value)}
                                placeholder="e.g., Morning Coffee Benefits"
                                className="w-full bg-zinc-50 border border-zinc-200 rounded-xl p-3 text-zinc-900 outline-none focus:border-zinc-400"
                            />
                        </div>

                        {activeType === ResearchType.Text && (
                        <textarea
                            className="w-full bg-zinc-50 border border-zinc-200 rounded-xl p-4 text-zinc-900 outline-none focus:border-zinc-400 h-32 resize-none"
                            value={inputText}
                            onChange={(e) => setInputText(e.target.value)}
                            placeholder="Paste a health claim or social media post here to verify..."
                        />
                        )}

                        {activeType === ResearchType.Image && (
                        <div className="flex flex-col gap-4">
                            <label className="block w-full border-2 border-dashed border-zinc-200 rounded-xl p-6 text-center cursor-pointer hover:bg-zinc-50 transition-colors">
                                <input 
                                    type="file" 
                                    accept="image/*" 
                                    onChange={handleFileUpload} 
                                    className="hidden"
                                />
                                <div className="text-3xl mb-2">📸</div>
                                <div className="text-sm font-medium text-zinc-700">Click to Upload Image</div>
                                <div className="text-xs text-zinc-400 mt-1">Supports JPG, PNG</div>
                            </label>
                            
                            {fileBase64 && (
                                <div className="relative group">
                                    <img src={fileBase64} className="h-48 w-full rounded-xl bg-zinc-100 object-contain border border-zinc-100" alt="Preview" />
                                    <button onClick={() => setFileBase64('')} className="absolute top-2 right-2 bg-black/50 text-white p-1 rounded-full opacity-0 group-hover:opacity-100 transition-opacity hover:bg-black/70">
                                        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
                                    </button>
                                </div>
                            )}
                            
                            <input 
                                className="w-full bg-zinc-50 border border-zinc-200 rounded-xl p-3 text-zinc-900 outline-none focus:border-zinc-400"
                                value={inputText}
                                onChange={(e) => setInputText(e.target.value)}
                                placeholder="Add a specific question about this image..."
                            />
                        </div>
                        )}

                        {activeType === ResearchType.Video && (
                        <div className="flex flex-col gap-4">
                            <label className="block w-full border-2 border-dashed border-zinc-200 rounded-xl p-6 text-center cursor-pointer hover:bg-zinc-50 transition-colors">
                                <input 
                                    type="file" 
                                    accept="video/*" 
                                    onChange={handleFileUpload} 
                                    className="hidden"
                                />
                                <div className="text-3xl mb-2">🎥</div>
                                <div className="text-sm font-medium text-zinc-700">Click to Upload Video</div>
                                <div className="text-xs text-zinc-400 mt-1">Supports MP4</div>
                            </label>

                            {fileBase64 && (
                                <div className="relative">
                                    <video src={fileBase64} controls className="h-48 w-full rounded-xl bg-black" />
                                    <button onClick={() => setFileBase64('')} className="absolute top-2 right-2 bg-black/50 text-white p-1 rounded-full hover:bg-black/70 z-10">
                                        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
                                    </button>
                                </div>
                            )}
                            
                            <input 
                                className="w-full bg-zinc-50 border border-zinc-200 rounded-xl p-3 text-zinc-900 outline-none focus:border-zinc-400"
                                value={inputText}
                                onChange={(e) => setInputText(e.target.value)}
                                placeholder="What specifically do you want to verify in this video?"
                            />
                        </div>
                        )}

                        {activeType === ResearchType.Audio && (
                        <div className="flex flex-col items-center justify-center py-8 gap-4">
                            {!isRecording && !fileBase64 && (
                                <button 
                                onClick={startRecording}
                                className="w-20 h-20 rounded-full bg-zinc-100 hover:bg-zinc-200 flex items-center justify-center border-2 border-zinc-300 transition-all text-3xl shadow-sm"
                                >
                                🎤
                                </button>
                            )}
                            {isRecording && (
                                <div className="flex flex-col items-center gap-2">
                                    <button 
                                    onClick={stopRecording}
                                    className="w-20 h-20 rounded-full bg-red-50 border-2 border-red-500 animate-pulse flex items-center justify-center text-red-500 font-bold"
                                    >
                                    STOP
                                    </button>
                                    <span className="text-xs text-red-500 font-medium animate-pulse">Recording...</span>
                                </div>
                            )}
                            {fileBase64 && (
                                <div className="w-full flex flex-col gap-2">
                                    <audio src={fileBase64} controls className="w-full" />
                                    <button onClick={() => setFileBase64('')} className="text-xs text-red-500 hover:underline self-end">Clear Recording</button>
                                </div>
                            )}
                            <p className="text-zinc-500 text-sm">Record a claim or upload audio to check.</p>
                        </div>
                        )}

                        <div className="flex flex-col md:flex-row items-start md:items-center justify-between mt-6 gap-4">
                        <label className="flex items-center gap-2 cursor-pointer group">
                            <input type="checkbox" checked={deepThink} onChange={(e) => setDeepThink(e.target.checked)} className="w-4 h-4 rounded border-zinc-300 bg-white text-zinc-900 focus:ring-zinc-400" />
                            <span className="text-sm text-zinc-500 group-hover:text-zinc-700">Enable Deep Thinking (Gemini Pro)</span>
                        </label>

                        <button
                            onClick={() => handleAnalysis()}
                            disabled={isProcessing || (!inputText && !fileBase64)}
                            className={`w-full md:w-auto px-8 py-3 rounded-lg font-bold transition-all shadow-sm flex items-center justify-center gap-2 ${
                            isProcessing 
                                ? 'bg-zinc-100 text-zinc-400 cursor-not-allowed border border-zinc-200' 
                                : 'bg-zinc-900 text-white hover:bg-zinc-800 hover:shadow-md'
                            }`}
                        >
                            {isProcessing && <div className="w-4 h-4 border-2 border-zinc-400 border-t-transparent rounded-full animate-spin"></div>}
                            {isProcessing ? 'Analyzing...' : 'Verify Claim'}
                        </button>
                        </div>
                    </div>

                    {/* Results Section */}
                    {result && (
                        <div className="bg-white rounded-2xl border border-zinc-200 shadow-sm transition-all mb-6">
                        <button 
                            type="button"
                            onClick={() => setIsResultExpanded(!isResultExpanded)}
                            className="w-full flex items-center justify-between p-4 text-left hover:bg-zinc-50 transition-colors select-none cursor-pointer"
                        >
                            <div className="flex items-center gap-3">
                                <div className={`px-3 py-1 rounded-full text-[10px] md:text-xs font-bold uppercase tracking-wider shrink-0 ${
                                result.verdict === Verdict.FACT ? 'bg-green-100 text-green-700 border border-green-200' :
                                result.verdict === Verdict.FALSE ? 'bg-red-100 text-red-700 border border-red-200' :
                                'bg-yellow-100 text-yellow-700 border border-yellow-200'
                                }`}>
                                {result.verdict}
                                </div>
                                <h3 className="text-base md:text-lg font-bold text-zinc-900 truncate">
                                    {result.title ? result.title : 'Analysis Result'}
                                </h3>
                            </div>
                            <svg 
                                xmlns="http://www.w3.org/2000/svg" 
                                width="20" 
                                height="20" 
                                viewBox="0 0 24 24" 
                                fill="none" 
                                stroke="currentColor" 
                                strokeWidth="2" 
                                strokeLinecap="round" 
                                strokeLinejoin="round" 
                                className={`text-zinc-400 transition-transform duration-200 ${isResultExpanded ? 'rotate-180' : ''}`}
                            >
                                <polyline points="6 9 12 15 18 9"></polyline>
                            </svg>
                        </button>
                        
                        {isResultExpanded && (
                            <div className="px-4 md:px-6 pb-6 pt-0 animate-in slide-in-from-top-1 fade-in duration-300">
                            <div className="h-px bg-zinc-100 w-full mb-4"></div>
                            <div className="prose prose-sm prose-zinc max-w-none text-zinc-700 mb-6 whitespace-pre-wrap leading-relaxed break-words">
                                {result.text}
                            </div>

                            {result.sources && result.sources.length > 0 && (
                                <div className="bg-zinc-50 rounded-lg p-3 border border-zinc-100 mb-4">
                                <h4 className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider mb-2">Sources</h4>
                                <ul className="space-y-1">
                                    {result.sources.map((source, idx) => (
                                    <li key={idx}>
                                        <a href={source} target="_blank" rel="noreferrer" className="text-xs text-blue-600 hover:underline truncate block">
                                        {source}
                                        </a>
                                    </li>
                                    ))}
                                </ul>
                                </div>
                            )}

                            <div className="flex justify-between items-center pt-2">
                                <button 
                                    onClick={handleSaveResult}
                                    className="text-xs text-zinc-900 bg-zinc-100 hover:bg-zinc-200 border border-zinc-200 px-3 py-2 rounded-lg font-bold flex items-center gap-2 transition-colors"
                                >
                                    <span>💾</span> Save Research
                                </button>

                                <button 
                                    onClick={() => setIsFeedbackOpen(true)}
                                    className="text-xs text-zinc-400 hover:text-zinc-800 flex items-center gap-1 transition-colors"
                                >
                                    <span>⚠️</span> Report Issue
                                </button>
                            </div>
                            </div>
                        )}
                        </div>
                    )}
                </>
            )}

      {/* Feedback Modal */}
      {isFeedbackOpen && (
        <div className="fixed inset-0 bg-black/20 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white border border-zinc-200 rounded-2xl p-6 w-full max-w-md shadow-xl animate-in zoom-in-95">
            <h3 className="text-xl font-bold mb-2 text-zinc-900">Feedback</h3>
            <p className="text-zinc-500 text-sm mb-4">Spot an error? Let us know so we can improve the analysis.</p>
            
            <textarea
              className="w-full bg-zinc-50 border border-zinc-200 rounded-xl p-3 outline-none text-zinc-900 h-32 mb-4 focus:border-zinc-400"
              placeholder="Describe the issue or provide correct information..."
              value={feedbackText}
              onChange={(e) => setFeedbackText(e.target.value)}
            />
            
            <div className="flex gap-3">
              <button 
                onClick={() => setIsFeedbackOpen(false)}
                className="flex-1 py-2.5 rounded-lg text-zinc-500 hover:bg-zinc-50 transition-colors font-medium"
              >
                Cancel
              </button>
              <button 
                onClick={submitFeedback}
                disabled={!feedbackText.trim()}
                className="flex-1 py-2.5 bg-zinc-900 text-white rounded-lg hover:bg-zinc-800 transition-colors font-medium disabled:opacity-50"
              >
                Send Feedback
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
    </div>
  );
};

export default ResearchHub;
