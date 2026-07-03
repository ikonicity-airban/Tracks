import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

// Safe dynamic resolution of directory path for both ESM and CJS runtimes
const currentDir = typeof __dirname !== "undefined" 
  ? __dirname 
  : path.dirname(fileURLToPath(import.meta.url));

const app = express();
const PORT = 3000;

// Set up larger limits for handling base64 audio uploads
app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ limit: "50mb", extended: true }));

// Initialize Gemini client on the server side
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    }
  }
});

// API endpoint to transcribe audio to text using gemini-3.5-flash
app.post("/api/transcribe", async (req, res) => {
  try {
    const { audio, mimeType } = req.body;
    if (!audio) {
      return res.status(400).json({ error: "Missing audio data" });
    }

    console.log(`Transcribing audio with mimeType: ${mimeType || "audio/webm"}`);

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: [
        {
          inlineData: {
            data: audio, // base64 string
            mimeType: mimeType || "audio/webm",
          },
        },
        "Please transcribe the spoken words in this audio exactly. Return only the transcription text, nothing else. If there are no spoken words, return empty text. If the audio is silent or unreadable, return empty text.",
      ],
    });

    const transcription = response.text?.trim() || "";
    res.json({ text: transcription });
  } catch (error: any) {
    console.error("Transcription error:", error);
    res.status(500).json({ error: error.message || "Failed to transcribe audio" });
  }
});

// API endpoint to organize note into custom project categories
app.post("/api/organize-note", async (req, res) => {
  try {
    const { title, content } = req.body;
    if (!title && !content) {
      return res.status(400).json({ error: "Missing title or content" });
    }

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: `You are an automatic note organizer. Based on the note's title and content, determine a suitable project category or group. It must be a short 1-2 word label.
Typical categories might be: Work, Personal, Health, Finance, Ideas, Shopping, Fitness, Travel, Home, Study. If it fits one of these, use it; otherwise, generate a suitable new 1-2 word category.

Note Title: ${title || "(untitled)"}
Note Content: ${content || ""}

Return ONLY the category name. No quotes, no explanations, no markdown.`,
    });

    const category = response.text?.trim() || "Uncategorized";
    res.json({ category });
  } catch (error: any) {
    console.error("Categorization error:", error);
    res.status(500).json({ error: error.message || "Failed to categorize note" });
  }
});

// API endpoint to query Gemini with web search grounding enabled
app.post("/api/assistant/chat", async (req, res) => {
  try {
    const { message, history, tasks, notes } = req.body;
    if (!message) {
      return res.status(400).json({ error: "Missing query message" });
    }

    let systemInstruction = "You are a smart, helpful daytime organizer assistant. You have access to Google Search grounding to give accurate, up-to-date and real-time answers. Help the user manage notes, diary entries, location reminders, schedule meetings, retrieve weather, and plan their day. Keep answers concise, clear, and action-oriented. Be supportive of both their spiritual growth (Bible studies, scriptures, prayers) and social/build-in-public achievements.";
    
    // Supplement system instructions with user's real-time tasks and diary entries if provided
    if (tasks && Array.isArray(tasks) && tasks.length > 0) {
      systemInstruction += "\n\nUSER'S ACTIVE TASKS & HABITS:\n" + tasks.map((t: any) => `- [${t.completed ? '✓' : ' '}] ${t.title} (Category: ${t.category || 'General'}, Due: ${t.dueDate || 'Today'})`).join("\n");
    }
    
    if (notes && Array.isArray(notes) && notes.length > 0) {
      systemInstruction += "\n\nUSER'S RECENT DIARY & GROWTH ENTRIES:\n" + notes.slice(0, 10).map((n: any) => `* Title: "${n.title}"\n  Category: ${n.category || 'General'}\n  Content excerpt: ${n.content?.substring(0, 400)}`).join("\n---\n");
    }

    systemInstruction += "\n\nUse the search tool when looking for real-time external data (e.g. weather, news, references). Use the user's tasks and notes context to help them schedule, plan, reflect, and strategize their growth when asked about themselves!";

    let contents: any[] = [];
    if (history && Array.isArray(history)) {
      history.forEach(h => {
        contents.push({
          role: h.role === 'user' ? 'user' : 'model',
          parts: [{ text: h.text }]
        });
      });
    }
    
    contents.push({
      role: 'user',
      parts: [{ text: message }]
    });

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: contents,
      config: {
        systemInstruction: systemInstruction,
        tools: [{ googleSearch: {} }] // Google Search Grounding tool
      }
    });

    const searchChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks;
    const searchSources = searchChunks?.map((chunk: any) => ({
      title: chunk.web?.title,
      uri: chunk.web?.uri
    })) || [];

    res.json({
      text: response.text || "No response generated.",
      sources: searchSources
    });
  } catch (error: any) {
    console.error("Assistant chat error:", error);
    res.status(500).json({ error: error.message || "Failed to query assistant" });
  }
});

// API endpoint to draft an email reply based on subject, body and tone
app.post("/api/email/draft-reply", async (req, res) => {
  try {
    const { subject, body, sender, tone } = req.body;
    if (!subject && !body) {
      return res.status(400).json({ error: "Missing subject or body context" });
    }

    const prompt = `You are an expert AI email companion. Draft a highly polished, contextual email reply based on the following incoming email:
Sender: ${sender || "Someone"}
Subject: ${subject}
Content: ${body}

Requested Response Tone: ${tone || "professional"}

Rules:
1. Return ONLY the drafted body of the email reply. Do not include subject line or placeholders like "[Your Name]".
2. If the tone is 'spiritual', weave in encouragement, warm reflections, or supportive vibes fitting a study group or spiritual community.
3. If 'friendly', make it warm and conversational.
4. If 'professional', keep it polite, clear, and business-appropriate.
5. If 'quick', make it a short 1-2 sentence polite acknowledgement.
6. Keep the response clean and ready to send.`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
    });

    res.json({ draftReplyText: response.text?.trim() || "" });
  } catch (error: any) {
    console.error("Email draft-reply error:", error);
    res.status(500).json({ error: error.message || "Failed to generate reply draft" });
  }
});

// API endpoint to extract actionable tasks from email content
app.post("/api/email/extract-tasks", async (req, res) => {
  try {
    const { subject, body, sender } = req.body;
    if (!subject && !body) {
      return res.status(400).json({ error: "Missing email context to extract tasks" });
    }

    const prompt = `Analyze this email from ${sender || "Unknown"} and extract clear, actionable tasks or todo items:
Subject: ${subject}
Body: ${body}

Generate a JSON list of tasks that the user should schedule. Distinguish between 'Spiritual / Study', 'Build in Public / Social', or 'General' categories depending on whether the task involves faith/fellowship, app-building/sharing, or standard work/personal duties. Provide a realistic due date estimate (in YYYY-MM-DD format) based on any deadlines mentioned in the email, or default to today's date if none are mentioned.`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING, description: "Actionable todo item title, e.g. 'Reply to feedback on Day Manager'" },
              category: { type: Type.STRING, description: "Must be exactly: 'Spiritual / Study', 'Build in Public / Social', or 'General'" },
              description: { type: Type.STRING, description: "Short context or description of what needs to be done" },
              dueDate: { type: Type.STRING, description: "YYYY-MM-DD due date" }
            },
            required: ["title", "category", "description", "dueDate"]
          }
        }
      }
    });

    const parsedTasks = JSON.parse(response.text?.trim() || "[]");
    res.json({ tasks: parsedTasks });
  } catch (error: any) {
    console.error("Email extract-tasks error:", error);
    res.status(500).json({ error: error.message || "Failed to extract tasks" });
  }
});

// API endpoint to log a diary/journal reflection based on email context
app.post("/api/email/log-reflection", async (req, res) => {
  try {
    const { subject, body, sender } = req.body;
    if (!subject && !body) {
      return res.status(400).json({ error: "Missing email context to log reflection" });
    }

    const prompt = `Reflect on the following email interaction from ${sender || "Unknown"}:
Subject: ${subject}
Body: ${body}

Create a personalized diary/journal reflection entry based on this interaction to help me track my growth, responses, and lessons.
Decide if this is more of a 'Spiritual / Study', 'Build in Public', or 'Personal' experience. Write a beautiful, structured entry detailing the experience, what is learned, and a plan or observation for personal growth.`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING, description: "Meaningful diary entry title, e.g., 'Reflections on Service and Support'" },
            category: { type: Type.STRING, description: "Must be exactly: 'Spiritual / Study', 'Build in Public', 'Personal', or 'Work'" },
            content: { type: Type.STRING, description: "The complete markdown-formatted journal entry documenting the lessons, challenges, and personal growth actions." }
          },
          required: ["title", "category", "content"]
        }
      }
    });

    const parsedReflection = JSON.parse(response.text?.trim() || "{}");
    res.json(parsedReflection);
  } catch (error: any) {
    console.error("Email log-reflection error:", error);
    res.status(500).json({ error: error.message || "Failed to log reflection" });
  }
});

// API endpoint to analyze a Google Drive file (meta-analysis)
app.post("/api/drive/analyze-file", async (req, res) => {
  try {
    const { name, mimeType, modifiedTime } = req.body;
    if (!name) {
      return res.status(400).json({ error: "Missing file name" });
    }

    const prompt = `You are a helpful daytime productivity companion. Analyze the metadata of this Google Drive file:
File Name: "${name}"
File Type: ${mimeType || "Unknown"}
Last Modified: ${modifiedTime || "Recently"}

Since we don't have the full binary content, deduce the file's likely significance, project association, or spiritual/build-in-public relevance based on its name and extension.
Provide:
1. A beautiful, realistic 2-3 sentence 'fileSummary'.
2. A list of 2-3 'extractedTasks' (each with 'title', 'category' (must be exactly 'Spiritual / Study', 'Build in Public / Social', or 'General'), 'description', and 'dueDate' in YYYY-MM-DD format).
3. A 'diaryReflection' containing a 'title', 'category' ('Spiritual / Study', 'Build in Public', 'Personal', or 'Work'), and 'content' (markdown-formatted reflection or prayer/observation for growth inspired by this file).`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            fileSummary: { type: Type.STRING, description: "Short summary of file relevance" },
            extractedTasks: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING, description: "Actionable item" },
                  category: { type: Type.STRING, description: "Spiritual / Study, Build in Public / Social, or General" },
                  description: { type: Type.STRING, description: "Brief context" },
                  dueDate: { type: Type.STRING, description: "YYYY-MM-DD format" }
                },
                required: ["title", "category", "description", "dueDate"]
              }
            },
            diaryReflection: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                category: { type: Type.STRING },
                content: { type: Type.STRING, description: "Markdown diary entry" }
              },
              required: ["title", "category", "content"]
            }
          },
          required: ["fileSummary", "extractedTasks", "diaryReflection"]
        }
      }
    });

    res.json(JSON.parse(response.text?.trim() || "{}"));
  } catch (error: any) {
    console.error("Drive file analyze error:", error);
    res.status(500).json({ error: error.message || "Failed to analyze file" });
  }
});

// API endpoint to generate encouragement or message drafts for Google Contacts
app.post("/api/contacts/generate-draft", async (req, res) => {
  try {
    const { name, email, tasks, notes } = req.body;
    if (!name) {
      return res.status(400).json({ error: "Missing contact name" });
    }

    let prompt = `You are a helpful and warm personal daytime productivity and spiritual companion. Draft a beautifully personalized email or message to send to this contact:
Contact Name: ${name}
Contact Email: ${email || "No Email"}

Weave in a gentle, warm touch based on the user's focus. Here is what the user is working on today:
`;

    if (tasks && Array.isArray(tasks) && tasks.length > 0) {
      prompt += "\nUser's Active Tasks:\n" + tasks.map((t: any) => `- ${t.title}`).join("\n");
    }
    if (notes && Array.isArray(notes) && notes.length > 0) {
      prompt += "\nUser's Recent Journal Topics:\n" + notes.slice(0, 3).map((n: any) => `- ${n.title}`).join("\n");
    }

    prompt += `\nRules:
1. Keep the drafted message under 150 words.
2. Weave in warm, positive, encouraging words or spiritual support (like a friendly reminder, shared goal, or a blessing) if appropriate.
3. Return a JSON object with 'messageText'. Do not include quotes or formatting around it.`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            messageText: { type: Type.STRING, description: "Encouraging draft email or text message content" }
          },
          required: ["messageText"]
        }
      }
    });

    res.json(JSON.parse(response.text?.trim() || "{}"));
  } catch (error: any) {
    console.error("Contacts generate draft error:", error);
    res.status(500).json({ error: error.message || "Failed to generate connection draft" });
  }
});

// Main async server runner
async function startServer() {
  // Configure Vite middleware in development or serve static assets in production
  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on port ${PORT}`);
  });
}

startServer();
