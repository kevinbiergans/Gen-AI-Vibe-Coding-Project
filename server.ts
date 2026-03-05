import express from 'express';
import { createServer as createViteServer } from 'vite';
import dotenv from 'dotenv';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

console.log("Server.ts: Starting up...");

dotenv.config();

// --- Types (Simplified from types.ts for the backend) ---
interface AIClassification {
  category: string;
  subtype: string;
  confidence: number;
  condition_hint: string;
  handling_flag: string[];
}

interface Submission {
  id: string;
  firstName: string;
  lastName: string;
  phone: string;
  address: string;
  status: string;
  items: any[];
  // ... other fields
}

// --- Mock Database (In-Memory) ---
// The student will replace this with a real database like PostgreSQL or MongoDB.
let submissions: Submission[] = [
    {
        id: 'demo-confirmed-1',
        firstName: 'Sarah',
        lastName: 'Miller',
        phone: '(574) 555-0199',
        address: '1234 N Eddy St, South Bend, IN 46617',
        status: 'confirmed',
        items: []
    }
];

async function startServer() {
  console.log("Server.ts: startServer() called");
  console.log("GEMINI_API_KEY available:", !!process.env.GEMINI_API_KEY);
  const app = express();
  const PORT = 3000;

  // Middlewares
  app.use(express.json({ limit: '50mb' })); // Increased limit for base64 images

  console.log("Initializing API routes...");

  // --- API Routes ---

  // 1. Health Check
  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  });

  app.get('/api/debug', (req, res) => {
    res.json({
      env: process.env.NODE_ENV,
      port: PORT,
      hasGeminiKey: !!process.env.GEMINI_API_KEY,
      submissionsCount: submissions.length
    });
  });

  // Test route
  app.get('/test', (req, res) => {
    res.send("Server is alive!");
  });

  // 2. Get All Submissions
  app.get('/api/submissions', (req, res) => {
    res.json(submissions);
  });

  // 3. Create a New Submission
  app.post('/api/submissions', (req, res) => {
    const newSubmission = {
      ...req.body,
      id: `sub-${Date.now()}`,
      status: 'pending_review'
    };
    submissions.push(newSubmission);
    res.status(201).json(newSubmission);
  });

  // 4. Update Submission Status
  app.patch('/api/submissions/:id', (req, res) => {
    const { id } = req.params;
    const { status } = req.body;
    
    const index = submissions.findIndex(s => s.id === id);
    if (index !== -1) {
      submissions[index].status = status;
      res.json(submissions[index]);
    } else {
      res.status(404).json({ error: 'Submission not found' });
    }
  });

  // --- Vite Middleware ---
  // This serves the React frontend from the same server.
  console.log("Setting up Vite middleware...");
  const vite = await createViteServer({
    server: { middlewareMode: true },
    appType: 'spa',
  });
  app.use(vite.middlewares);

  app.get('*', async (req, res, next) => {
    const url = req.originalUrl;
    console.log(`Catch-all route hit for URL: ${url}`);
    
    // Skip API routes
    if (url.startsWith('/api/')) {
      return next();
    }

    try {
      let template = await fs.readFile(path.resolve(__dirname, 'index.html'), 'utf-8');
      template = await vite.transformIndexHtml(url, template);
      res.status(200).set({ 'Content-Type': 'text/html' }).end(template);
    } catch (e) {
      console.error(`Error serving index.html for ${url}:`, e);
      vite.ssrFixStacktrace(e as Error);
      next(e);
    }
  });

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`
🚀 Furnish Forward Server Started
📍 Local: http://localhost:${PORT}
🛠️ API Health: http://localhost:${PORT}/api/health
    `);
  });
}

startServer().catch(err => {
  console.error("Failed to start server:", err);
});
