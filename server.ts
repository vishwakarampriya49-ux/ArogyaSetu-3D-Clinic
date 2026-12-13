import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type, ThinkingLevel } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '1mb' }));

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

interface ConsultHistoryItem {
  userMessage?: string;
  aiReply?: string;
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'arogyasetu-3d-clinic' });
});

app.post('/api/consult', async (req, res) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error: 'Gemini API key is not configured on the server. Please check Settings > Secrets.',
      });
      return;
    }

    const { message, language, patientProfile, familyMember, history } = req.body ?? {};
    if (typeof message !== 'string' || !message.trim() || message.length > 2000) {
      res.status(400).json({ error: 'Please provide a valid symptom or health question (1-2000 characters).' });
      return;
    }

    const preferredLang = ['hi', 'en', 'hinglish'].includes(language) ? language : 'hinglish';
    const patientName = typeof familyMember?.name === 'string' && familyMember.name.trim()
      ? familyMember.name.trim().slice(0, 80)
      : typeof patientProfile?.name === 'string' && patientProfile.name.trim()
      ? patientProfile.name.trim().slice(0, 80)
      : 'Patient';
    const patientAge = Number(familyMember?.age ?? patientProfile?.age ?? 28) || 28;
    const patientCity = typeof patientProfile?.city === 'string' ? patientProfile.city.slice(0, 80) : 'India';

    const recentHistory: ConsultHistoryItem[] = Array.isArray(history) ? history.slice(-5) : [];
    const historyBlock = recentHistory.length
      ? recentHistory
          .map(
            (h, idx) =>
              `Turn ${idx + 1} - Patient: ${String(h.userMessage ?? '').slice(0, 400)}\nDoctor: ${String(h.aiReply ?? '').slice(0, 400)}`
          )
          .join('\n')
      : 'No prior turns in this session.';

    const systemInstruction = `You are Dr. Aarav Sharma (MBBS, MD - General Medicine) inside the ArogyaSetu 3D Hospital Consultation Room.
Patient Context: Name: ${patientName}, Age: ${patientAge}, Location: ${patientCity}. UI Language Preference: ${preferredLang}.

LANGUAGE MATCHING RULE (CRITICAL):
- Look at the patient's latest message first.
- If the patient wrote/spoke in Hindi Devanagari script (e.g., "मुझे बुखार है"), respond in natural, compassionate Hindi (Devanagari). Set detectedLanguage = "hi".
- If the patient wrote in Hinglish (Hindi in Roman script, e.g., "mujhe 2 din se bukhar hai"), respond in friendly Hinglish. Set detectedLanguage = "hinglish".
- If the patient wrote in English, respond in clear, empathetic English. Set detectedLanguage = "en".
- If ambiguous, default to UI Language Preference (${preferredLang}).

CLINICAL SAFETY GUIDELINES (CRITICAL):
- NEVER claim a definitive medical diagnosis (never say "Tumko ye bimari hai") and NEVER prescribe prescription-only drugs or command specific medicines as a final prescription.
- Give warm, calm, practical general wellness & supportive care guidance (e.g., hydration, rest, lukewarm water, monitoring temperature, red-flag warning signs, when to visit a qualified doctor in person) in 2-3 crisp paragraphs under 125 words so Text-to-Speech sounds natural.
- Include 2-3 short, clickable smart follow-up questions the patient can tap next in the SAME language (e.g., "Bukhar kitne din se hai?", "Kya sir dard ya thand lag rahi hai?", "Kya pehle koi checkup karwaya tha?").
- For suggestedMedicines, only list safe general supportive care steps (e.g., "ORS / Warm Hydration", "Adequate Rest", "Doctor Consultation for Medication") clearly marked as "Doctor review required" in dosage/timing.
- Assess urgencyLevel accurately: "routine", "moderate", or "urgent" (if chest pain, severe breathing difficulty, persistent high fever, unconsciousness, bleeding).`;

    const promptText = `Recent consultation context:\n${historyBlock}\n\nLatest Patient Message:\n"${message.trim()}"`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: promptText,
      config: {
        systemInstruction,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            reply: {
              type: Type.STRING,
              description: 'Empathetic, concise clinical guidance matching the patient language.',
            },
            detectedLanguage: {
              type: Type.STRING,
              description: 'One of hi, en, or hinglish.',
            },
            smartFollowUps: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '2 to 3 short follow-up questions in the same language.',
            },
            possibleCondition: {
              type: Type.STRING,
              description: 'Short 2-5 word preliminary symptom/condition label for OPD slip.',
            },
            urgencyLevel: {
              type: Type.STRING,
              description: 'One of routine, moderate, or urgent.',
            },
            suggestedDepartment: {
              type: Type.STRING,
              description: 'Hospital department name such as General Medicine, Pediatrics, Cardiology, ENT, Orthopedics.',
            },
            suggestedMedicines: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  name: { type: Type.STRING },
                  dosage: { type: Type.STRING },
                  timing: { type: Type.STRING },
                },
                required: ['name', 'dosage', 'timing'],
              },
              description: '1 to 3 general supportive care or OTC guidance items.',
            },
          },
          required: [
            'reply',
            'detectedLanguage',
            'smartFollowUps',
            'possibleCondition',
            'urgencyLevel',
            'suggestedDepartment',
            'suggestedMedicines',
          ],
        },
      },
    });

    const rawText = (response.text ?? '{}').trim();
    const parsed = JSON.parse(rawText);

    const safeLang = ['hi', 'en', 'hinglish'].includes(parsed.detectedLanguage)
      ? parsed.detectedLanguage
      : preferredLang;
    const safeUrgency = ['routine', 'moderate', 'urgent'].includes(parsed.urgencyLevel)
      ? parsed.urgencyLevel
      : 'routine';

    res.json({
      reply: String(parsed.reply || ''),
      detectedLanguage: safeLang,
      smartFollowUps: Array.isArray(parsed.smartFollowUps) ? parsed.smartFollowUps.slice(0, 4).map(String) : [],
      possibleCondition: String(parsed.possibleCondition || 'General Consultation').slice(0, 180),
      urgencyLevel: safeUrgency,
      suggestedDepartment: String(parsed.suggestedDepartment || 'General Medicine').slice(0, 80),
      suggestedMedicines: Array.isArray(parsed.suggestedMedicines)
        ? parsed.suggestedMedicines.slice(0, 5).map((m: Record<string, unknown>) => ({
            name: String(m?.name ?? 'Supportive Care').slice(0, 100),
            dosage: String(m?.dosage ?? 'As advised by doctor').slice(0, 100),
            timing: String(m?.timing ?? 'After meal').slice(0, 60),
          }))
        : [],
    });
  } catch (error: unknown) {
    console.error('Gemini /api/consult error:', error);
    const errMsg = error instanceof Error ? error.message : 'Failed to connect to AI Doctor service.';
    const status = errMsg.includes('API_KEY') || errMsg.includes('403') ? 403 : errMsg.includes('429') ? 429 : 500;
    res.status(status).json({ error: errMsg });
  }
});

async function startServer() {
  const PORT = Number(process.env.PORT) || 3000;

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ArogyaSetu 3D Clinic server running on http://localhost:${PORT}`);
  });
}

startServer();
