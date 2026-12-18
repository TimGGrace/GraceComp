import { createFileRoute } from "@tanstack/react-router";
import { existsSync } from "node:fs";
import { readdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import { auth, isAdminEmail } from "../../server/auth";

const deleteInput = z.object({
  filename: z.string().regex(/^[a-zA-Z0-9_-]+\.json$/),
  index: z.number().int().nonnegative(),
  name: z.string().min(1),
});

function getRecipesDirectory() {
  const candidates = [
    path.resolve(process.cwd(), "apps/web/src/components/recipes"),
    path.resolve(process.cwd(), "src/components/recipes"),
  ];
  return candidates.find((candidate) => existsSync(candidate)) ?? candidates[0];
}

async function requireAdmin(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers });
  return Boolean(session?.user && isAdminEmail(session.user.email));
}

export const Route = createFileRoute("/api/admin-recipes")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        if (!await requireAdmin(request)) return Response.json({ error: "Admin access required." }, { status: 403 });

        const directory = getRecipesDirectory();
        const filenames = (await readdir(directory).catch(() => [])).filter((name) => name.endsWith(".json"));
        const recipes: Array<Record<string, unknown>> = [];
        for (const filename of filenames) {
          try {
            const collection = JSON.parse(await readFile(path.join(directory, filename), "utf8"));
            const heading = collection.heading ?? collection.title ?? path.basename(filename, ".json");
            if (!Array.isArray(collection.recipes)) continue;
            collection.recipes.forEach((recipe: Record<string, unknown>, index: number) => {
              recipes.push({
                id: `${filename}:${index}`,
                filename,
                index,
                heading,
                recipe: {
                  ...recipe,
                  steps: recipe.steps ?? recipe.instructions ?? [],
                  ingredients: Array.isArray(recipe.ingredients)
                    ? recipe.ingredients.map((ingredient: Record<string, unknown>) => ingredient.ingredients && !ingredient.items
                      ? { ...ingredient, items: ingredient.ingredients }
                      : ingredient)
                    : [],
                },
              });
            });
          } catch {
            // Leave malformed collection files untouched.
          }
        }
        return Response.json(recipes);
      },
      DELETE: async ({ request }) => {
        if (!await requireAdmin(request)) return Response.json({ error: "Admin access required." }, { status: 403 });

        let input: z.infer<typeof deleteInput>;
        try {
          input = deleteInput.parse(await request.json());
        } catch {
          return Response.json({ error: "Select a valid recipe to remove." }, { status: 400 });
        }

        const directory = getRecipesDirectory();
        const filePath = path.join(directory, input.filename);
        let collection: { recipes?: Array<{ name?: unknown }>; [key: string]: unknown };
        try {
          collection = JSON.parse(await readFile(filePath, "utf8"));
        } catch {
          return Response.json({ error: "That recipe is no longer available. Refresh and try again." }, { status: 404 });
        }

        if (!Array.isArray(collection.recipes) || collection.recipes[input.index]?.name !== input.name) {
          return Response.json({ error: "That recipe has changed. Refresh and try again." }, { status: 409 });
        }

        collection.recipes.splice(input.index, 1);
        if (collection.recipes.length === 0) await unlink(filePath);
        else await writeFile(filePath, `${JSON.stringify(collection, null, 2)}\n`, "utf8");

        return Response.json({ ok: true });
      },
    },
  },
});
