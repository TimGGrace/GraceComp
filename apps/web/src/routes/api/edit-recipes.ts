import { createFileRoute } from "@tanstack/react-router";
import { existsSync } from "node:fs";
import { readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import { auth, isAllowedEmail } from "../../server/auth";

function directory() {
  const paths = [path.resolve(process.cwd(), "apps/web/src/components/recipes"), path.resolve(process.cwd(), "src/components/recipes")];
  return paths.find(existsSync) ?? paths[0];
}
async function authorized(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers });
  return Boolean(session?.user && isAllowedEmail(session.user.email));
}
const inputSchema = z.object({
  filename: z.string().regex(/^[a-zA-Z0-9_-]+\.json$/), index: z.number().int().nonnegative(), name: z.string().min(1),
  title: z.string().trim().min(1).max(200), creditAuthor: z.string().trim().max(200), creditLink: z.string().trim().max(2000),
  ingredients: z.array(z.object({ name: z.string().max(200), items: z.string().max(20_000) })).min(1).max(20),
  instructions: z.string().trim().min(1).max(20_000),
}).superRefine((v, c) => v.ingredients.forEach((i, n) => {
  if (!i.items.trim()) c.addIssue({ code: "custom", path: ["ingredients", n, "items"], message: "Ingredients cannot be blank." });
  if (v.ingredients.length > 1 && !i.name.trim()) c.addIssue({ code: "custom", path: ["ingredients", n, "name"], message: "Section titles are required." });
}));

export const Route = createFileRoute("/api/edit-recipes")({ server: { handlers: {
  GET: async ({ request }) => {
    if (!await authorized(request)) return Response.json({ error: "Access required." }, { status: 403 });
    const files = (await readdir(directory()).catch(() => [])).filter((f) => f.endsWith(".json"));
    const entries = [];
    for (const filename of files) try {
      const collection = JSON.parse(await readFile(path.join(directory(), filename), "utf8"));
      if (!Array.isArray(collection.recipes)) continue;
      collection.recipes.forEach((recipe: any, index: number) => entries.push({ id: `${filename}:${index}`, filename, index, heading: collection.heading ?? collection.title ?? filename, recipe }));
    } catch { /* skip malformed collection */ }
    return Response.json(entries);
  },
  PUT: async ({ request }) => {
    if (!await authorized(request)) return Response.json({ error: "Access required." }, { status: 403 });
    let input: z.infer<typeof inputSchema>;
    try { input = inputSchema.parse(await request.json()); } catch { return Response.json({ error: "Please check the recipe details and try again." }, { status: 400 }); }
    const file = path.join(directory(), input.filename);
    let collection: any;
    try { collection = JSON.parse(await readFile(file, "utf8")); } catch { return Response.json({ error: "Recipe unavailable. Refresh and try again." }, { status: 404 }); }
    const current = collection.recipes?.[input.index];
    if (!current || current.name !== input.name) return Response.json({ error: "Recipe changed. Refresh and try again." }, { status: 409 });
    collection.recipes[input.index] = { name: input.title, ingredients: input.ingredients.length === 1
      ? input.ingredients[0].items.split(/\r?\n/).map((x) => x.trim()).filter(Boolean)
      : input.ingredients.map((x) => ({ name: x.name.trim(), ingredients: x.items.split(/\r?\n/).map((line) => line.trim()).filter(Boolean) })),
      instructions: input.instructions.split(/\r?\n/).map((x) => x.trim()).filter(Boolean),
      ...(input.creditAuthor || input.creditLink ? { reference: { author: input.creditAuthor, weblink: input.creditLink } } : {}) };
    await writeFile(file, `${JSON.stringify(collection, null, 2)}\n`, "utf8");
    return Response.json({ ok: true });
  },
} } });
