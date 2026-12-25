import { existsSync, readFileSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { config as loadEnvFile } from "dotenv";
import { betterAuth } from "better-auth";

const envFilePaths = [
  path.resolve(process.cwd(), "apps/web/.env"),
  path.resolve(process.cwd(), ".env"),
].filter((candidate) => existsSync(candidate));

for (const envFilePath of envFilePaths) {
  loadEnvFile({ path: envFilePath });
}

function getEnv(name: string): string | undefined {
  const metaEnv = typeof import.meta !== "undefined" && "env" in import.meta
    ? (import.meta as ImportMeta & { env?: Record<string, string | boolean | undefined> }).env
    : undefined;

  const fromMeta = metaEnv?.[name];
  if (typeof fromMeta === "string" && fromMeta.length > 0) {
    return fromMeta;
  }

  const fromProcess = process.env?.[name];
  if (typeof fromProcess === "string" && fromProcess.length > 0) {
    return fromProcess;
  }

  return undefined;
}

const baseUrl = getEnv("BETTER_AUTH_URL")
  ?? getEnv("VITE_BETTER_AUTH_URL")
  ?? (process.env.NODE_ENV === "production" ? "https://food.tgrace.dev" : "http://localhost:3001");
const googleClientId = getEnv("VITE_GOOGLE_CLIENT_ID") ?? "";
const googleClientSecret = getEnv("VITE_GOOGLE_CLIENT_SECRET") ?? "";
const allowedUsersFilePath = getEnv("VITE_ALLOWED_USERS_FILE");
const authSecret = getEnv("BETTER_AUTH_SECRET") ?? getEnv("VITE_BETTER_AUTH_SECRET") ?? "gracecomp-local-development-secret";

export function resolveAllowedUsersFilePath() {
  if (allowedUsersFilePath) {
    return path.isAbsolute(allowedUsersFilePath)
      ? allowedUsersFilePath
      : path.resolve(process.cwd(), allowedUsersFilePath);
  }

  // The app runs with either the workspace directory (apps/web) or the
  // monorepo root as its working directory, depending on the command used.
  const candidates = [
    path.resolve(process.cwd(), "apps/web/src/auth/allowed-users.json"),
    path.resolve(process.cwd(), "src/auth/allowed-users.json"),
  ];

  return candidates.find((candidate) => existsSync(candidate)) ?? candidates[0];
}

type AllowedUsersFile = {
  allowedUsers?: string[];
  allowedEmails?: string[];
  admin?: string[];
};

function getAllowedUsersFile(): AllowedUsersFile {
  const filePath = resolveAllowedUsersFilePath();

  if (!existsSync(filePath)) {
    throw new Error(`Missing authorized users file at ${filePath}`);
  }

  return JSON.parse(readFileSync(filePath, "utf-8")) as AllowedUsersFile;
}

function normalizeEmails(emails: string[] = []) {
  return emails.map((email) => email.trim().toLowerCase()).filter(Boolean);
}

export function getAllowedUsers(): string[] {
  const parsed = getAllowedUsersFile();
  const emails = parsed.allowedUsers ?? parsed.allowedEmails ?? [];

  return normalizeEmails([...emails, ...(parsed.admin ?? [])]);
}

export function isAdminEmail(email?: string | null) {
  if (!email) return false;
  return normalizeEmails(getAllowedUsersFile().admin).includes(email.trim().toLowerCase());
}

export async function addAllowedEmail(email: string) {
  const filePath = resolveAllowedUsersFilePath();
  const parsed = getAllowedUsersFile();
  const allowedUsers = normalizeEmails(parsed.allowedUsers ?? parsed.allowedEmails);
  const admin = normalizeEmails(parsed.admin);
  if (!allowedUsers.includes(email) && !admin.includes(email)) allowedUsers.push(email);
  await mkdir(path.dirname(filePath), { recursive: true });
  await writeFile(filePath, `${JSON.stringify({ ...parsed, allowedUsers, admin }, null, 2)}\n`, "utf8");
}

export async function removeAllowedEmail(email: string) {
  const filePath = resolveAllowedUsersFilePath();
  const parsed = getAllowedUsersFile();
  const allowedUsers = normalizeEmails(parsed.allowedUsers ?? parsed.allowedEmails).filter((allowed) => allowed !== email);
  const admin = normalizeEmails(parsed.admin);
  await mkdir(path.dirname(filePath), { recursive: true });
  await writeFile(filePath, `${JSON.stringify({ ...parsed, allowedUsers, admin }, null, 2)}\n`, "utf8");
}

export function isAllowedEmail(email?: string | null) {
  if (!email) return false;
  return getAllowedUsers().includes(email.trim().toLowerCase());
}

export const auth = betterAuth({
  baseURL: baseUrl,
  basePath: "/api/auth",
  secret: authSecret,
  socialProviders: {
    google: {
      prompt: "select_account",
      clientId: googleClientId,
      clientSecret: googleClientSecret,
    },
  },
  databaseHooks: {
    user: {
      create: {
        before: async (user) => {
          const email = user.email?.toLowerCase();
          if (!isAllowedEmail(email)) {
            throw new Error("This Google account is not authorized to access this application.");
          }

          return { data: user };
        },
      },
    },
  },
  session: {
    cookieCache: {
      enabled: true,
      maxAge: 7 * 24 * 60 * 60,
      strategy: "jwe",
      refreshCache: { updateAge: 60 },
    },
  },
  account: {
    storeStateStrategy: "cookie",
    storeAccountCookie: true,
  },
});
