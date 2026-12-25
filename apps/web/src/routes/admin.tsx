import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@GraceRecipe/ui/components/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@GraceRecipe/ui/components/card";
import { Input } from "@GraceRecipe/ui/components/input";
import { Recipe } from "../components/recipeApp";
import RecipePanel from "../components/recipePanel";
import Loader from "../components/loader";
import { authClient } from "../server/auth-client";

type RecipeEntry = { id: string; filename: string; index: number; heading: string; recipe: Recipe };

export const Route = createFileRoute("/admin")({ component: AdminPage });

function AdminPage() {
  const { data: session, isPending } = authClient.useSession();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [emails, setEmails] = useState<string[]>([]);
  const [removeEmail, setRemoveEmail] = useState("");
  const [confirmEmailRemoval, setConfirmEmailRemoval] = useState(false);
  const [saving, setSaving] = useState(false);
  const [recipes, setRecipes] = useState<RecipeEntry[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [confirmRecipeRemoval, setConfirmRecipeRemoval] = useState(false);
  const [loadingRecipes, setLoadingRecipes] = useState(true);
  const [removingRecipe, setRemovingRecipe] = useState(false);

  const loadEmails = async () => {
    const response = await fetch("/api/admin-users");
    if (response.status === 403) { void navigate({ to: "/", replace: true }); return; }
    if (!response.ok) throw new Error("Could not load allowed users.");
    const result = await response.json() as { emails: string[] };
    setEmails(result.emails);
  };

  const loadRecipes = async () => {
    setLoadingRecipes(true);
    try {
      const response = await fetch("/api/admin-recipes");
      if (response.status === 403) { void navigate({ to: "/", replace: true }); return; }
      if (!response.ok) throw new Error("Could not load recipes.");
      setRecipes(await response.json() as RecipeEntry[]);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not load recipes.");
    } finally {
      setLoadingRecipes(false);
    }
  };

  useEffect(() => {
    if (isPending) return;
    if (!session?.user) { void navigate({ to: "/", replace: true }); return; }
    void loadEmails().catch((error) => toast.error(error instanceof Error ? error.message : "Could not load allowed users."));
    void loadRecipes();
  }, [isPending, navigate, session?.user]);

  if (isPending || !session?.user) return <Loader />;

  const addEmail = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    try {
      const response = await fetch("/api/admin-users", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Could not add email.");
      toast.success("Email added to allowed users.");
      setEmail("");
      await loadEmails();
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not add email."); }
    finally { setSaving(false); }
  };

  const deleteEmail = async () => {
    if (!removeEmail) return;
    if (!confirmEmailRemoval) { setConfirmEmailRemoval(true); return; }
    setSaving(true);
    try {
      const response = await fetch("/api/admin-users", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: removeEmail }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Could not remove email.");
      toast.success("Email removed from allowed users.");
      setRemoveEmail("");
      setConfirmEmailRemoval(false);
      await loadEmails();
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not remove email."); setConfirmEmailRemoval(false); }
    finally { setSaving(false); }
  };

  const selectedRecipe = recipes.find((entry) => entry.id === selectedId);
  const deleteRecipe = async () => {
    if (!selectedRecipe) return;
    if (!confirmRecipeRemoval) { setConfirmRecipeRemoval(true); return; }
    setRemovingRecipe(true);
    try {
      const response = await fetch("/api/admin-recipes", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ filename: selectedRecipe.filename, index: selectedRecipe.index, name: selectedRecipe.recipe.name }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Could not remove the recipe.");
      toast.success("Recipe removed.");
      setSelectedId("");
      setConfirmRecipeRemoval(false);
      await loadRecipes();
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not remove the recipe."); setConfirmRecipeRemoval(false); }
    finally { setRemovingRecipe(false); }
  };

  return <main id="display-area" className="mx-auto flex w-full max-w-xl flex-col items-center gap-4 p-4">
    <Card>
      <CardHeader><CardTitle>Manage allowed users</CardTitle></CardHeader>
      <CardContent className="space-y-6">
        <div className="space-y-3 border-t pt-5">
          <h2 className="font-medium">Add email</h2>
          <div className="flex flex-col gap-3 sm:flex-row">
            <form onSubmit={addEmail} className="flex flex-col gap-3 sm:flex-row">
              <Input type="email" required maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} placeholder="name@example.com" aria-label="Email address to add" />
              <Button type="submit" disabled={saving}>{saving ? "Saving…" : "Add email"}</Button>
            </form>
          </div>
        </div>
        <div className="space-y-3 border-t pt-5">
          <h2 className="font-medium">Remove email</h2>
          <div className="flex flex-col gap-3 sm:flex-row">
            <select aria-label="Email address to remove" className="min-w-0 flex-1 rounded-md border bg-background px-3 py-2" value={removeEmail} disabled={saving || emails.length === 0} onChange={(event) => { setRemoveEmail(event.target.value); setConfirmEmailRemoval(false); }}>
              <option value="">{emails.length ? "Choose an email" : "No removable emails"}</option>
              {emails.map((allowedEmail) => <option key={allowedEmail} value={allowedEmail}>{allowedEmail}</option>)}
            </select>
            <Button type="button" variant="destructive" disabled={saving || !removeEmail} onClick={() => void deleteEmail()}>{saving ? "Saving…" : confirmEmailRemoval ? "Press again to remove" : "Remove email"}</Button>
          </div>
        </div>
      </CardContent>
    </Card>

    <Card>
      <CardHeader><CardTitle>Remove a recipe</CardTitle><CardDescription>Select a recipe to review it before removing it from the site.</CardDescription></CardHeader>
      <CardContent className="space-y-4">
        <label htmlFor="recipe-to-remove" className="block text-sm font-medium">Recipe</label>
        <select id="recipe-to-remove" className="w-full rounded-md border bg-background px-3 py-2" value={selectedId} disabled={loadingRecipes || recipes.length === 0} onChange={(event) => { setSelectedId(event.target.value); setConfirmRecipeRemoval(false); }}>
          <option value="">{loadingRecipes ? "Loading recipes…" : recipes.length ? "Choose a recipe" : "No recipes available"}</option>
          {recipes.map((entry) => <option key={entry.id} value={entry.id}>{entry.recipe.name} — {entry.heading}</option>)}
        </select>
        {selectedRecipe && <><RecipePanel recipe={selectedRecipe.recipe} /><div className="flex justify-end"><Button type="button" variant="destructive" onClick={() => void deleteRecipe()} disabled={removingRecipe}>{removingRecipe ? "Removing…" : confirmRecipeRemoval ? "Press again to remove" : "Remove recipe"}</Button></div></>}
      </CardContent>
    </Card>
  </main>;
}
