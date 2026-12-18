import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@GraceRecipe/ui/components/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@GraceRecipe/ui/components/card";
import { Recipe } from "../components/recipeApp";
import RecipePanel from "../components/recipePanel";
import Loader from "../components/loader";
import { authClient } from "../server/auth-client";

type RecipeEntry = {
  id: string;
  filename: string;
  index: number;
  heading: string;
  recipe: Recipe;
};

export const Route = createFileRoute("/removeRecipe")({ component: RemoveRecipePage });

function RemoveRecipePage() {
  const { data: session, isPending } = authClient.useSession();
  const navigate = useNavigate();
  const [recipes, setRecipes] = useState<RecipeEntry[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [loading, setLoading] = useState(true);
  const [removing, setRemoving] = useState(false);

  const loadRecipes = async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/admin-recipes");
      if (response.status === 403) {
        void navigate({ to: "/", replace: true });
        return;
      }
      if (!response.ok) throw new Error("Could not load recipes.");
      setRecipes(await response.json() as RecipeEntry[]);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not load recipes.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isPending) return;
    if (!session?.user) {
      void navigate({ to: "/", replace: true });
      return;
    }
    void loadRecipes();
  }, [isPending, navigate, session?.user]);

  if (isPending || !session?.user) return <Loader />;

  const selectedRecipe = recipes.find((entry) => entry.id === selectedId);

  const removeRecipe = async () => {
    if (!selectedRecipe) return;
    if (!confirming) {
      setConfirming(true);
      return;
    }

    setRemoving(true);
    try {
      const response = await fetch("/api/admin-recipes", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ filename: selectedRecipe.filename, index: selectedRecipe.index, name: selectedRecipe.recipe.name }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Could not remove the recipe.");
      toast.success("Recipe removed.");
      setSelectedId("");
      setConfirming(false);
      await loadRecipes();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not remove the recipe.");
      setConfirming(false);
    } finally {
      setRemoving(false);
    }
  };

  return <main id="display-area" className="p-4">
    <Card className="mx-auto max-w-3xl">
      <CardHeader>
        <CardTitle>Remove a recipe</CardTitle>
        <CardDescription>Select a recipe to review it before removing it from the site.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <label htmlFor="recipe-to-remove" className="block text-sm font-medium">Recipe</label>
        <select
          id="recipe-to-remove"
          className="w-full rounded-md border bg-background px-3 py-2"
          value={selectedId}
          disabled={loading || recipes.length === 0}
          onChange={(event) => { setSelectedId(event.target.value); setConfirming(false); }}
        >
          <option value="">{loading ? "Loading recipes…" : recipes.length ? "Choose a recipe" : "No recipes available"}</option>
          {recipes.map((entry) => <option key={entry.id} value={entry.id}>{entry.recipe.name} — {entry.heading}</option>)}
        </select>
      </CardContent>
    </Card>
    {selectedRecipe && <div className="mx-auto mt-4 max-w-3xl space-y-4">
      <RecipePanel recipe={selectedRecipe.recipe} />
      <div className="flex justify-center">
        <Button type="button" variant="destructive" onClick={() => void removeRecipe()} disabled={removing}>
          {removing ? "Removing…" : confirming ? "Are you sure?" : "Remove recipe"}
        </Button>
      </div>
    </div>}
  </main>;
}
