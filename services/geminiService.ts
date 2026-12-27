// Client-side API service proxying to backend endpoints

export interface ClaimAnalysisResult {
  text: string;
  sources: string[];
}

export interface FoodAnalysisResult {
  name?: string;
  description?: string;
  calories?: number;
  macros?: {
    protein: number;
    carbs: number;
    fats: number;
  };
  servingSizeAssumption?: string;
}

// 1. Analyze text/claims with search grounding
export const analyzeClaim = async (query: string, deepThink: boolean = false): Promise<ClaimAnalysisResult> => {
  const response = await fetch('/api/gemini/analyze-claim', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, deepThink }),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.error || `Analysis failed (${response.status})`);
  }

  return response.json();
};

// 2. Analyze image for Atom creation (extract ingredients/macros)
export const analyzeAtomImage = async (base64Image: string): Promise<FoodAnalysisResult> => {
  const response = await fetch('/api/gemini/analyze-atom-image', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ base64Image }),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.error || `Image analysis failed (${response.status})`);
  }

  return response.json();
};

// 3. Analyze Food Text for Nutrition
export const analyzeFoodText = async (text: string): Promise<FoodAnalysisResult> => {
  const response = await fetch('/api/gemini/analyze-food-text', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text }),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.error || `Food analysis failed (${response.status})`);
  }

  return response.json();
};

// 4. Analyze Image for Research
export const analyzeImageResearch = async (base64Image: string, promptText: string): Promise<string> => {
  const response = await fetch('/api/gemini/analyze-image-research', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ base64Image, promptText }),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.error || `Image research failed (${response.status})`);
  }

  const data = await response.json();
  return data.text || '';
};

// 5. Analyze Video for Research
export const analyzeVideoResearch = async (base64Video: string, promptText: string): Promise<string> => {
  const response = await fetch('/api/gemini/analyze-video-research', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ base64Video, promptText }),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.error || `Video research failed (${response.status})`);
  }

  const data = await response.json();
  return data.text || '';
};

// 6. Transcribe Audio
export const transcribeAudio = async (base64Audio: string): Promise<string> => {
  const response = await fetch('/api/gemini/transcribe-audio', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ base64Audio }),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.error || `Audio transcription failed (${response.status})`);
  }

  const data = await response.json();
  return data.text || '';
};

// 7. Find Correlations between journal entries and habits
export const findCorrelations = async (journalText: string, atomsList: string[]): Promise<string> => {
  const response = await fetch('/api/gemini/find-correlations', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ journalText, atomsList }),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.error || `Correlation analysis failed (${response.status})`);
  }

  const data = await response.json();
  return data.text || '';
};

// 8. Stream Content Helper (SSE)
export const streamContent = async (
  prompt: string,
  onChunk: (chunk: string) => void,
  options?: { model?: string; systemInstruction?: string }
): Promise<void> => {
  const response = await fetch('/api/gemini/stream', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt, ...options }),
  });

  if (!response.ok || !response.body) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.error || `Stream failed (${response.status})`);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n\n');
    buffer = lines.pop() || '';

    for (const line of lines) {
      if (line.startsWith('data: ')) {
        const payload = line.slice(6).trim();
        if (payload === '[DONE]') return;
        try {
          const parsed = JSON.parse(payload);
          if (parsed.error) throw new Error(parsed.error);
          if (parsed.text) onChunk(parsed.text);
        } catch (e) {
          console.error('Error parsing SSE chunk:', e);
        }
      }
    }
  }
};

// 9. Live API WebSocket Connection Helper
export const createLiveWebSocket = (): WebSocket => {
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return new WebSocket(`${protocol}//${window.location.host}/live`);
};
