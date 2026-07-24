import { env } from "cloudflare:workers";

export interface RuntimeEnv {
  DB: D1Database;
  ORIGINALS: R2Bucket;
  GEMINI_API_KEY: string;
  GEMINI_MODEL?: string;
  FIREBASE_WEB_API_KEY: string;
  SCHOOLMATE_FRONTEND_URL: string;
  CLASSMAP_RETURN_URL: string;
}

export function runtimeEnv(): RuntimeEnv {
  return env as unknown as RuntimeEnv;
}
