import express from "express";
import cors from "cors";
import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { surveyJson as sampleSurvey } from "./sample-survey.ts";

type SurveyRecord = {
  id: string;
  json: Record<string, unknown>;
  theme: Record<string, unknown> | null;
  createdAt: string;
  updatedAt: string;
};
type ResponseRecord = {
  id: string;
  surveyId: string;
  data: Record<string, unknown>;
  createdAt: string;
};
type Db = { surveys: SurveyRecord[]; responses: ResponseRecord[] };

const DATA_DIR = join(dirname(fileURLToPath(import.meta.url)), "data");
const DB_FILE = join(DATA_DIR, "db.json");
const PORT = Number(process.env.PORT ?? 3002);

function load(): Db {
  if (existsSync(DB_FILE)) return JSON.parse(readFileSync(DB_FILE, "utf8"));
  const now = new Date().toISOString();
  return {
    surveys: [{ id: randomUUID(), json: sampleSurvey, theme: null, createdAt: now, updatedAt: now }],
    responses: [],
  };
}

const db = load();

function persist() {
  mkdirSync(DATA_DIR, { recursive: true });
  const tmp = `${DB_FILE}.tmp`;
  writeFileSync(tmp, JSON.stringify(db, null, 2));
  renameSync(tmp, DB_FILE); // atomic replace so a crash never leaves a half-written file
}
persist();

// Mock backend for local development: serves surveys from server/data/db.json and stores responses there.
// Only the two endpoints the survey app calls are implemented; the FastAPI backend will replace this.
const app = express();
app.use(cors());
app.use(express.json({ limit: "5mb" }));

app.get("/api/surveys/:id", (req, res) => {
  const survey = db.surveys.find((s) => s.id === req.params.id);
  if (!survey) return res.status(404).json({ error: "Survey not found" });
  res.json(survey);
});

app.post("/api/surveys/:id/responses", (req, res) => {
  if (!db.surveys.some((s) => s.id === req.params.id))
    return res.status(404).json({ error: "Survey not found" });
  const response: ResponseRecord = {
    id: randomUUID(),
    surveyId: req.params.id,
    data: req.body?.data ?? {},
    createdAt: new Date().toISOString(),
  };
  db.responses.push(response);
  persist();
  res.status(201).json(response);
});

app.listen(PORT, (err?: Error) => {
  if (err) throw err; // e.g. EADDRINUSE: something else already uses this port
  console.log(`API listening on http://localhost:${PORT}`);
  console.log("Survey links (with `npm run dev`):");
  db.surveys.forEach((s) => console.log(`  http://localhost:4200/surveys/${s.id}`));
});
