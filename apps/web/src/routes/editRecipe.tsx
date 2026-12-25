import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { authClient } from "../server/auth-client";
import Loader from "../components/loader";
import { toast } from "sonner";

type Entry = { id: string; filename: string; index: number; heading: string; recipe: { name: string; ingredients: any[]; steps?: string[]; instructions?: string[]; reference?: { author?: string; weblink?: string } } };
type Values = { title: string; creditAuthor: string; creditLink: string; ingredients: { name: string; items: string }[]; instructions: string };
const blank: Values = { title: "", creditAuthor: "", creditLink: "", ingredients: [{ name: "", items: "" }], instructions: "" };
const lines = (v: unknown) => Array.isArray(v) ? v.join("\n") : typeof v === "string" ? v : "";
async function responseJson(response: Response): Promise<unknown> {
  try {
    const text = await response.text();
    return text ? JSON.parse(text) : undefined;
  } catch {
    return undefined;
  }
}

export const Route = createFileRoute("/editRecipe")({ component: EditRecipePage });
function EditRecipePage() {
  const { data: session, isPending } = authClient.useSession();
  const navigate = useNavigate();
  const [entries, setEntries] = useState<Entry[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [values, setValues] = useState<Values>(blank);
  const [confirming, setConfirming] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (isPending) return;
    if (!session?.user) { void navigate({ to: "/", replace: true }); return; }
    void fetch("/api/edit-recipes").then(async (r) => {
      if (r.status === 403) { void navigate({ to: "/", replace: true }); return []; }
      if (!r.ok) throw new Error("Could not load recipes.");
      const result = await responseJson(r);
      if (!Array.isArray(result)) throw new Error("Could not load recipes.");
      return result as Entry[];
    }).then(setEntries).catch((e) => toast.error(e instanceof Error ? e.message : "Could not load recipes.")).finally(() => setLoading(false));
  }, [isPending, navigate, session?.user]);

  if (isPending || !session?.user) return <Loader />;
  const selected = entries.find((entry) => entry.id === selectedId);
  const loadSelected = (entry?: Entry) => {
    if (!entry) { setValues(blank); return; }
    const ingredients = entry.recipe.ingredients ?? [];
    const hasNamedSections = ingredients.some((x: any) => !Array.isArray(x) && typeof x === "object" && x !== null && typeof x.name === "string" && x.name.trim());
    const ingredientValues = ingredients.length === 0
      ? blank.ingredients
      : hasNamedSections
        ? ingredients.map((x: any) => Array.isArray(x) ? { name: "", items: lines(x) } : typeof x === "string" ? { name: "", items: x } : { name: x.name ?? "", items: lines(x.items ?? x.ingredients) })
        : [{ name: "", items: ingredients.flatMap((x: any) => Array.isArray(x) ? x : typeof x === "string" ? [x] : Array.isArray(x?.ingredients) ? x.ingredients : typeof x?.items === "string" ? [x.items] : []).join("\n") }];
    setValues({ title: entry.recipe.name, creditAuthor: entry.recipe.reference?.author ?? "", creditLink: entry.recipe.reference?.weblink ?? "",
      ingredients: ingredientValues,
      instructions: lines(entry.recipe.steps ?? entry.recipe.instructions) });
  };
  const change = (key: keyof Values, value: any) => setValues((old) => ({ ...old, [key]: value }));
  const save = async () => {
    if (!selected) return;
    if (!confirming) { setConfirming(true); return; }
    setSaving(true);
    try {
      const response = await fetch("/api/edit-recipes", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...values, filename: selected.filename, index: selected.index, name: selected.recipe.name }) });
      const result = await responseJson(response) as { error?: unknown } | undefined;
      if (!response.ok) throw new Error(typeof result?.error === "string" ? result.error : "Could not save recipe.");
      if (!result || typeof result !== "object") throw new Error("Could not confirm the recipe was saved. Refresh and check before trying again.");
      toast.success("Recipe updated."); setConfirming(false);
      const updated = { ...selected, recipe: { ...selected.recipe, name: values.title } };
      setEntries((old) => old.map((x) => x.id === selected.id ? updated : x)); setSelectedId(updated.id);
    } catch (e) { toast.error(e instanceof Error ? e.message : "Could not save recipe."); setConfirming(false); }
    finally { setSaving(false); }
  };
  return <main className="mx-auto max-w-3xl space-y-4 p-4">
    <section className="rounded-lg border p-5"><h1 className="mb-1 text-xl font-semibold">Edit recipe</h1><p className="mb-4 text-sm text-muted-foreground">Choose a recipe to edit.</p>
      <label className="mb-2 block text-sm font-medium" htmlFor="recipe-select">Recipe</label><select id="recipe-select" className="w-full rounded-md border bg-background px-3 py-2" value={selectedId} disabled={loading} onChange={(e) => { const id = e.target.value; setSelectedId(id); loadSelected(entries.find((x) => x.id === id)); setConfirming(false); }}><option value="">{loading ? "Loading recipes…" : entries.length ? "Choose a recipe" : "No recipes available"}</option>{entries.map((e) => <option key={e.id} value={e.id}>{e.recipe.name} — {e.heading}</option>)}</select>
    </section>
    {selected && <section className="space-y-4 rounded-lg border p-5"><div><label className="mb-1 block text-sm font-medium">Recipe section</label><input className="w-full rounded-md border bg-muted px-3 py-2" value={selected.heading} disabled /></div>
      <Field label="Recipe title" value={values.title} onChange={(v) => change("title", v)} /><Field label="Author" value={values.creditAuthor} onChange={(v) => change("creditAuthor", v)} /><Field label="Credit link" value={values.creditLink} onChange={(v) => change("creditLink", v)} />
      <div className="space-y-3"><h2 className="font-medium">Ingredients</h2>{values.ingredients.map((item, i) => <div key={i} className="space-y-2 rounded border p-3">{values.ingredients.length > 1 && <Field label="Section title" value={item.name} onChange={(v) => change("ingredients", values.ingredients.map((x, n) => n === i ? { ...x, name: v } : x))} />}<TextField label="Ingredients (one per line)" value={item.items} onChange={(v) => change("ingredients", values.ingredients.map((x, n) => n === i ? { ...x, items: v } : x))} />{values.ingredients.length > 1 && <button type="button" className="text-sm text-destructive" onClick={() => change("ingredients", values.ingredients.filter((_, n) => n !== i))}>Remove section</button>}</div>)}<button type="button" className="text-sm underline" onClick={() => change("ingredients", [...values.ingredients, { name: "", items: "" }])}>Add ingredient section</button></div>
      <TextField label="Instructions (one step per line)" value={values.instructions} onChange={(v) => change("instructions", v)} />
      <div className="flex justify-end gap-3 pt-2"><button type="button" className="rounded-md bg-destructive px-4 py-2 text-destructive-foreground" disabled={saving} onClick={() => void save()}>{saving ? "Saving…" : confirming ? "Are you Sure?" : "Save"}</button><button type="button" className="rounded-md bg-muted px-4 py-2" disabled={saving} onClick={() => { loadSelected(selected); setConfirming(false); }}>Cancel</button></div>
    </section>}
  </main>;
}
function Field({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) { return <label className="block space-y-1 text-sm font-medium">{label}<input className="w-full rounded-md border bg-background px-3 py-2 font-normal" value={value} onChange={(e) => onChange(e.target.value)} /></label>; }
function TextField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) { return <label className="block space-y-1 text-sm font-medium">{label}<textarea className="min-h-28 w-full rounded-md border bg-background px-3 py-2 font-normal" value={value} onChange={(e) => onChange(e.target.value)} /></label>; }
