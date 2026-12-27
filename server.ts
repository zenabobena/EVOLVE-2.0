import express, { Request, Response } from 'express';
import { createServer } from 'http';
import { WebSocketServer, WebSocket } from 'ws';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type, ThinkingLevel, LiveServerMessage, Modality } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const server = createServer(app);
const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;

// Body parser limits for base64 images and videos
app.use(express.json({ limit: '60mb' }));
app.use(express.urlencoded({ extended: true, limit: '60mb' }));

// Initialize GoogleGenAI server-side client
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

// Helper to sanitize base64 inputs (stripping data: prefix if present)
function parseBase64(input: string, fallbackMime: string) {
  if (input.startsWith('data:')) {
    const match = input.match(/^data:([^;]+);base64,(.+)$/s);
    if (match) {
      return { mimeType: match[1], data: match[2] };
    }
    const commaIndex = input.indexOf(',');
    if (commaIndex !== -1) {
      return { mimeType: fallbackMime, data: input.slice(commaIndex + 1) };
    }
  }
  return { mimeType: fallbackMime, data: input };
}

// 1. Analyze Claim (Text or Transcribed Audio)
app.post('/api/gemini/analyze-claim', async (req: Request, res: Response) => {
  try {
    const { query, deepThink = false } = req.body;
    if (!query) {
      return res.status(400).json({ error: 'Query is required' });
    }

    const config: any = {
      tools: [{ googleSearch: {} }],
      temperature: 0,
      thinkingConfig: {
        thinkingLevel: deepThink ? ThinkingLevel.HIGH : ThinkingLevel.LOW,
      },
    };

    const prompt = `
    Analyze the following health/lifestyle claim. 
    Verify if it is FACT, FALSE, or MIXED based on scientific evidence. 
    Provide a detailed explanation and cite sources.
    
    Claim: "${query}"
  `;

    const response = await ai.models.generateContent({
      model: 'gemini-3.8-flash',
      contents: prompt,
      config,
    });

    const grounding = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
    const sources = grounding
      .map((c: any) => c.web?.uri)
      .filter((uri: string | undefined) => uri !== undefined) as string[];

    return res.json({
      text: response.text || '',
      sources: [...new Set(sources)],
    });
  } catch (error: any) {
    console.error('Claim analysis error:', error);
    return res.status(500).json({ error: error.message || 'Claim analysis failed' });
  }
});

// 2. Analyze Atom Image (extract nutrition/macros/item details)
app.post('/api/gemini/analyze-atom-image', async (req: Request, res: Response) => {
  try {
    const { base64Image } = req.body;
    if (!base64Image) {
      return res.status(400).json({ error: 'base64Image is required' });
    }

    const { mimeType, data } = parseBase64(base64Image, 'image/jpeg');

    const response = await ai.models.generateContent({
      model: 'gemini-3.8-flash',
      contents: {
        parts: [
          { inlineData: { mimeType, data } },
          {
            text: "Identify this item. If it's food/supplement, estimate calories and macros. If quantity is unclear, assume a standard serving size and specify it in 'servingSizeAssumption'. Return JSON.",
          },
        ],
      },
      config: {
        temperature: 0,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            name: { type: Type.STRING },
            description: { type: Type.STRING },
            calories: { type: Type.NUMBER },
            macros: {
              type: Type.OBJECT,
              properties: {
                protein: { type: Type.NUMBER },
                carbs: { type: Type.NUMBER },
                fats: { type: Type.NUMBER },
              },
            },
            servingSizeAssumption: { type: Type.STRING },
          },
        },
      },
    });

    const text = response.text || '{}';
    return res.json(JSON.parse(text));
  } catch (error: any) {
    console.error('Atom image analysis error:', error);
    return res.status(500).json({ error: error.message || 'Image analysis failed' });
  }
});

// 3. Analyze Food Text
app.post('/api/gemini/analyze-food-text', async (req: Request, res: Response) => {
  try {
    const { text } = req.body;
    if (!text) {
      return res.status(400).json({ error: 'text is required' });
    }

    const response = await ai.models.generateContent({
      model: 'gemini-3.8-flash',
      contents: `Estimate the calories and macros for this food item/meal: "${text}". 
      If the quantity is not specified (e.g. 'cottage cheese' without an amount), assume a standard serving size (e.g. '1/2 cup') and explicitly state this in the 'servingSizeAssumption' field.
      Return a JSON object.`,
      config: {
        temperature: 0,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            calories: { type: Type.NUMBER },
            macros: {
              type: Type.OBJECT,
              properties: {
                protein: { type: Type.NUMBER },
                carbs: { type: Type.NUMBER },
                fats: { type: Type.NUMBER },
              },
            },
            servingSizeAssumption: {
              type: Type.STRING,
              description: "The assumed serving size used for calculation, e.g. 'Assumed 1 cup based on standard serving'",
            },
          },
        },
      },
    });

    const output = response.text || '{}';
    return res.json(JSON.parse(output));
  } catch (error: any) {
    console.error('Food text analysis error:', error);
    return res.status(500).json({ error: error.message || 'Food text analysis failed' });
  }
});

// 4. Analyze Image for Research
app.post('/api/gemini/analyze-image-research', async (req: Request, res: Response) => {
  try {
    const { base64Image, promptText = '' } = req.body;
    if (!base64Image) {
      return res.status(400).json({ error: 'base64Image is required' });
    }

    const { mimeType, data } = parseBase64(base64Image, 'image/jpeg');

    const response = await ai.models.generateContent({
      model: 'gemini-3.8-flash',
      contents: {
        parts: [
          { inlineData: { mimeType, data } },
          {
            text: `Analyze this image regarding health/lifestyle. ${promptText}. Verify if it is FACT, FALSE, or MIXED. Provide a clear explanation.`,
          },
        ],
      },
      config: {
        temperature: 0,
      },
    });

    return res.json({ text: response.text || '' });
  } catch (error: any) {
    console.error('Image research error:', error);
    return res.status(500).json({ error: error.message || 'Image research analysis failed' });
  }
});

// 5. Analyze Video for Research
app.post('/api/gemini/analyze-video-research', async (req: Request, res: Response) => {
  try {
    const { base64Video, promptText = '' } = req.body;
    if (!base64Video) {
      return res.status(400).json({ error: 'base64Video is required' });
    }

    const { mimeType, data } = parseBase64(base64Video, 'video/mp4');

    const response = await ai.models.generateContent({
      model: 'gemini-3.8-flash',
      contents: {
        parts: [
          { inlineData: { mimeType, data } },
          {
            text: `Analyze this video content regarding health/lifestyle. ${promptText}. Verify if it is FACT, FALSE, or MIXED. Provide a clear explanation.`,
          },
        ],
      },
      config: {
        temperature: 0,
      },
    });

    return res.json({ text: response.text || '' });
  } catch (error: any) {
    console.error('Video analysis error:', error);
    return res.status(500).json({ error: error.message || 'Video analysis failed' });
  }
});

// 6. Transcribe Audio
app.post('/api/gemini/transcribe-audio', async (req: Request, res: Response) => {
  try {
    const { base64Audio, mimeType = 'audio/mp3' } = req.body;
    if (!base64Audio) {
      return res.status(400).json({ error: 'base64Audio is required' });
    }

    const parsed = parseBase64(base64Audio, mimeType);

    const response = await ai.models.generateContent({
      model: 'gemini-3.5-transcribe',
      contents: {
        parts: [
          { inlineData: { mimeType: parsed.mimeType, data: parsed.data } },
          { text: 'Transcribe this audio accurately.' },
        ],
      },
      config: {
        temperature: 0,
      },
    });

    return res.json({ text: response.text || '' });
  } catch (error: any) {
    console.error('Audio transcription error:', error);
    return res.status(500).json({ error: error.message || 'Audio transcription failed' });
  }
});

// 7. Find Correlations between journal and habits
app.post('/api/gemini/find-correlations', async (req: Request, res: Response) => {
  try {
    const { journalText, atomsList = [] } = req.body;
    if (!journalText && atomsList.length === 0) {
      return res.status(400).json({ error: 'journalText or habits are required' });
    }

    const response = await ai.models.generateContent({
      model: 'gemini-3.8-flash',
      contents: `
        Based on these journal entries and daily habits (Atoms), find correlations or causations.
        Journal: ${journalText || 'None recorded'}
        Habits: ${atomsList.join(', ')}
        
        Keep it concise and helpful.
      `,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        temperature: 0.2,
      },
    });

    return res.json({ text: response.text || '' });
  } catch (error: any) {
    console.error('Correlation error:', error);
    return res.status(500).json({ error: error.message || 'Correlation analysis failed' });
  }
});

// 8. Streaming Content Generation (SSE)
app.post('/api/gemini/stream', async (req: Request, res: Response) => {
  try {
    const { prompt, model = 'gemini-3.8-flash', systemInstruction } = req.body;
    if (!prompt) {
      return res.status(400).json({ error: 'Prompt is required' });
    }

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');

    const responseStream = await ai.models.generateContentStream({
      model,
      contents: prompt,
      config: systemInstruction ? { systemInstruction } : undefined,
    });

    for await (const chunk of responseStream) {
      if (chunk.text) {
        res.write(`data: ${JSON.stringify({ text: chunk.text })}\n\n`);
      }
    }
    res.write('data: [DONE]\n\n');
    res.end();
  } catch (err: any) {
    console.error('Stream error:', err);
    if (!res.headersSent) {
      return res.status(500).json({ error: err.message || 'Streaming failed' });
    }
    res.write(`data: ${JSON.stringify({ error: err.message })}\n\n`);
    res.end();
  }
});

// WebSocket Server for Live API (/live)
const wss = new WebSocketServer({ server, path: '/live' });

wss.on('connection', async (clientWs: WebSocket) => {
  let session: any = null;
  try {
    session = await ai.live.connect({
      model: 'gemini-3.8-live',
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Zephyr' } },
        },
        systemInstruction: 'You are an intelligent lifestyle and wellness voice assistant in EVOLVE 2.0.',
      },
      callbacks: {
        onmessage: (message: LiveServerMessage) => {
          const audio = message.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data;
          if (audio && clientWs.readyState === WebSocket.OPEN) {
            clientWs.send(JSON.stringify({ audio }));
          }
          if (message.serverContent?.interrupted && clientWs.readyState === WebSocket.OPEN) {
            clientWs.send(JSON.stringify({ interrupted: true }));
          }
        },
        onclose: () => {
          if (clientWs.readyState === WebSocket.OPEN) {
            clientWs.close();
          }
        },
        onerror: (err: any) => {
          console.error('Live API session error:', err);
          if (clientWs.readyState === WebSocket.OPEN) {
            clientWs.send(JSON.stringify({ error: err?.message || 'Live session error' }));
          }
        },
      },
    });

    clientWs.on('message', (data) => {
      try {
        const parsed = JSON.parse(data.toString());
        if (parsed.audio) {
          session.sendRealtimeInput({
            audio: { data: parsed.audio, mimeType: 'audio/pcm;rate=16000' },
          });
        } else if (parsed.text) {
          session.sendRealtimeInput({
            text: parsed.text,
          });
        }
      } catch (err) {
        console.error('Failed to parse client message for live session:', err);
      }
    });

    clientWs.on('close', () => {
      if (session) {
        try {
          session.close();
        } catch (_) {}
      }
    });
  } catch (error: any) {
    console.error('Failed to establish Live API connection:', error);
    if (clientWs.readyState === WebSocket.OPEN) {
      clientWs.send(JSON.stringify({ error: error.message || 'Failed to connect to Live API' }));
      clientWs.close();
    }
  }
});

// Vite middleware in dev or static files in production
if (process.env.NODE_ENV === 'production') {
  app.use(express.static(path.resolve(__dirname, 'dist')));
  app.get('*', (_req: Request, res: Response) => {
    res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
  });
} else {
  const { createServer: createViteServer } = await import('vite');
  const vite = await createViteServer({
    server: { middlewareMode: true },
    appType: 'spa',
  });
  app.use(vite.middlewares);
}

server.listen(PORT, '0.0.0.0', () => {
  console.log(`EVOLVE 2.0 full-stack server running on http://0.0.0.0:${PORT}`);
});
