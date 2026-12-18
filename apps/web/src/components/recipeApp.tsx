export type Recipe = {
  name: string;
  ingredients: NamedList[] | string[];
  steps: string[];
  reference?: Reference;
};

export type NamedList = {
  name: string;
  items: string[];
};

export type RecipeCollection = {
  heading: string;
  recipes: Recipe[];
};

export type Reference = {
  author: string;
  weblink: string;
};

export async function loadRecipeCollections(): Promise<RecipeCollection[]> {
  const response = await fetch("/api/recipes");
  if (!response.ok) throw new Error("Could not load recipes.");

  const collections = await response.json() as Array<{
    heading?: string;
    title?: string;
    recipes?: Array<Record<string, any>>;
  }>;

  return collections
    .filter((collection) => (collection.heading || collection.title) && Array.isArray(collection.recipes))
    .map((collection) => ({
      heading: collection.heading ?? collection.title!,
      recipes: collection.recipes!.map((recipe) => ({
        ...recipe,
        steps: recipe.steps ?? recipe.instructions ?? [],
        ingredients: Array.isArray(recipe.ingredients)
          ? recipe.ingredients.map((ingredient) => ingredient.ingredients && !ingredient.items
            ? { ...ingredient, items: ingredient.ingredients }
            : ingredient)
          : [],
      })),
    }));
}
