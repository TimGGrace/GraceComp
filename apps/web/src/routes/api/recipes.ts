import { createFileRoute } from "@tanstack/react-router";
import { existsSync } from "node:fs";
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import { auth, isAllowedEmail } from "../../server/auth";

const recipeInput = z.object({
  title: z.string().trim().min(1).max(200),
  section: z.string().trim().min(1).max(100),
  creditAuthor: z.string().trim().max(200),
  creditLink: z.string().trim().url().or(z.literal("")),
  ingredients: z.array(z.object({ name: z.string().max(200), items: z.string().max(20_000) })).min(1).max(20),
  instructions: z.string().trim().min(1).max(20_000),
}).superRefine((value, context) => {
  value.ingredients.forEach((ingredient, index) => {
    if (!ingredient.items.trim()) context.addIssue({ code: "custom", path: ["ingredients", index, "items"], message: "Ingredients cannot be blank." });
    if (value.ingredients.length > 1 && !ingredient.name.trim()) context.addIssue({ code: "custom", path: ["ingredients", index, "name"], message: "Section titles are required when there are multiple sections." });
  });
});

function getRecipesDirectory() {
  const candidates = [
    path.resolve(process.cwd(), "apps/web/src/components/recipes"),
    path.resolve(process.cwd(), "src/components/recipes"),
  ];
  return candidates.find((candidate) => existsSync(candidate)) ?? candidates[0];
}

function slugify(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "recipes";
}

export const Route = createFileRoute("/api/recipes")({
  server: {
    handlers: {
      GET: async () => {
        const directory = getRecipesDirectory();
        const filenames = (await readdir(directory).catch(() => [])).filter((name) => name.endsWith(".json"));
        const collections = await Promise.all(filenames.map(async (filename) => {
          try {
            return JSON.parse(await readFile(path.join(directory, filename), "utf8"));
          } catch {
            return null;
          }
        }));
        return Response.json(collections.filter(Boolean));
      },
      POST: async ({ request }) => {
        const session = await auth.api.getSession({ headers: request.headers });
        if (!session?.user || !isAllowedEmail(session.user.email)) {
          return Response.json({ error: "You are not authorized to add recipes." }, { status: 403 });
        }

        let input: z.infer<typeof recipeInput>;
        try {
          input = recipeInput.parse(await request.json());
        } catch {
          return Response.json({ error: "Please check the recipe details and try again." }, { status: 400 });
        }

        const directory = getRecipesDirectory();
        await mkdir(directory, { recursive: true });
        const filenames = (await readdir(directory)).filter((name) => name.endsWith(".json"));
        let destination: string | undefined;
        let collection: { title?: string; heading?: string; recipes: unknown[] } | undefined;

        for (const filename of filenames) {
          const filePath = path.join(directory, filename);
          try {
            const parsed = JSON.parse(await readFile(filePath, "utf8"));
            const heading = parsed.heading ?? parsed.title;
            if (typeof heading === "string" && heading.trim().toLowerCase() === input.section.toLowerCase() && Array.isArray(parsed.recipes)) {
              destination = filePath;
              collection = parsed;
              break;
            }
          } catch {
            // Ignore malformed collection files and leave them untouched.
          }
        }

        if (collection && destination) {
          collection.recipes.push(toStoredRecipe(input));
          await writeFile(destination, `${JSON.stringify(collection, null, 2)}\n`, "utf8");
        } else {
          const baseName = `r${slugify(input.section).replace(/(^|-)([a-z])/g, (_, separator, letter) => `${separator}${letter.toUpperCase()}`)}`;
          let filename = `${baseName}.json`;
          let suffix = 2;
          while (filenames.includes(filename)) filename = `${baseName}${suffix++}.json`;
          destination = path.join(directory, filename);
          await writeFile(destination, `${JSON.stringify({ title: input.section, recipes: [toStoredRecipe(input)] }, null, 2)}\n`, { encoding: "utf8", flag: "wx" });
        }

        return Response.json({ ok: true, section: input.section });
      },
    },
  },
});

function toStoredRecipe(input: z.infer<typeof recipeInput>) {
  return {
    name: input.title,
    ingredients: input.ingredients.length === 1
      ? input.ingredients[0].items.split(/\r?\n/).map((line) => line.trim()).filter(Boolean)
      : input.ingredients.map((section) => ({ name: section.name.trim(), ingredients: section.items.split(/\r?\n/).map((line) => line.trim()).filter(Boolean) })),
    instructions: input.instructions.split(/\r?\n/).map((line) => line.trim()).filter(Boolean),
    ...(input.creditAuthor || input.creditLink
      ? { reference: { author: input.creditAuthor, weblink: input.creditLink } }
      : {}),
  };
}
