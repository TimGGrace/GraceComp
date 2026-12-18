import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Controller, useFieldArray, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";

import { Button } from "@GraceRecipe/ui/components/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@GraceRecipe/ui/components/card";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel, FieldSet } from "@GraceRecipe/ui/components/field";
import { Input } from "@GraceRecipe/ui/components/input";
import { Separator } from "@GraceRecipe/ui/components/separator";
import { Textarea } from "@GraceRecipe/ui/components/textarea";
import { authClient } from "../server/auth-client";
import Loader from "../components/loader";

const formSchema = z.object({
  title: z.string().trim().min(1, "Recipe title cannot be blank."),
  section: z.string().trim().min(1, "Recipe section cannot be blank."),
  creditAuthor: z.string(),
  creditLink: z.string(),
  ingredients: z.array(z.object({ name: z.string(), items: z.string() })).min(1),
  instructions: z.string().trim().min(1, "Instructions cannot be blank."),
}).superRefine((value, context) => {
  value.ingredients.forEach((section, index) => {
    if (!section.items.trim()) context.addIssue({ code: "custom", path: ["ingredients", index, "items"], message: "Ingredients cannot be blank." });
    if (value.ingredients.length > 1 && !section.name.trim()) context.addIssue({ code: "custom", path: ["ingredients", index, "name"], message: "A title is required when there are multiple ingredient sections." });
  });
});

type RecipeFormValues = z.infer<typeof formSchema>;

export const Route = createFileRoute("/newRecipe")({ component: RouteComponent });

function RouteComponent() {
  const { data: session, isPending } = authClient.useSession();
  const navigate = useNavigate();

  useEffect(() => {
    if (!isPending && !session?.user) {
      void navigate({ to: "/", replace: true });
    }
  }, [isPending, navigate, session?.user]);

  if (isPending) return <Loader />;
  if (!session?.user) return null;

  return (
    <main id="display-area" className="p-4">
      <NewRecipeForm />
    </main>
  );
}

function NewRecipeForm() {
  const navigate = useNavigate();
  const [recipeSections, setRecipeSections] = useState<string[]>([]);
  const form = useForm<RecipeFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: { title: "", section: "", creditAuthor: "", creditLink: "", ingredients: [{ name: "", items: "" }], instructions: "" },
  });
  const ingredientSections = useFieldArray({ control: form.control, name: "ingredients" });
  const ingredientValues = useWatch({ control: form.control, name: "ingredients" });

  useEffect(() => {
    let active = true;
    void fetch("/api/recipes")
      .then(async (response) => {
        if (!response.ok) return [];
        const collections: unknown = await response.json();
        if (!Array.isArray(collections)) return [];
        return collections
          .map((collection) => {
            if (!collection || typeof collection !== "object") return "";
            const record = collection as { title?: unknown; heading?: unknown };
            const title = record.heading ?? record.title;
            return typeof title === "string" ? title.trim() : "";
          })
          .filter(Boolean);
      })
      .then((sections: string[]) => {
        if (active) setRecipeSections([...new Set(sections)].sort((a, b) => a.localeCompare(b)));
      })
      .catch(() => undefined);
    return () => { active = false; };
  }, []);

  const onSubmit = async (value: RecipeFormValues) => {
    try {
      const response = await fetch("/api/recipes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(value),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Could not save the recipe.");
      toast.success("Recipe added", { description: `Saved to ${result.section}.`, position: "bottom-right" });
      form.reset();
      await navigate({ to: "/" });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save the recipe.", { position: "bottom-right" });
    }
  };

  return (
    <Card className="mx-auto max-w-3xl">
      <CardHeader>
        <CardTitle>New Recipe</CardTitle>
        <CardDescription>Add the recipe details and its source.</CardDescription>
      </CardHeader>
      <Separator />
      <CardContent>
        <form id="new-recipe-form" onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
          <FieldSet>
            <FieldDescription>Recipe Details</FieldDescription>
            <FieldGroup>
              <Controller name="title" control={form.control} render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor={field.name}>Recipe title</FieldLabel>
                  <Input {...field} id={field.name} placeholder="Recipe title" aria-invalid={fieldState.invalid} />
                  {fieldState.error && <FieldError errors={[fieldState.error]} />}
                </Field>
              )} />
              <Controller name="section" control={form.control} render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor={field.name}>Recipe section</FieldLabel>
                  <Input {...field} id={field.name} list="recipe-section-options" placeholder="Choose or type a recipe section" aria-invalid={fieldState.invalid} />
                  <datalist id="recipe-section-options">
                    {recipeSections.map((section) => <option key={section} value={section} />)}
                  </datalist>
                  {fieldState.error && <FieldError errors={[fieldState.error]} />}
                </Field>
              )} />
            </FieldGroup>
          </FieldSet>
          <Separator />
          <FieldSet>
            <FieldDescription>Recipe Credit</FieldDescription>
            <FieldGroup>
              <Controller name="creditAuthor" control={form.control} render={({ field }) => (
                <Field><FieldLabel htmlFor={field.name}>Author</FieldLabel><Input {...field} id={field.name} placeholder="Author" /></Field>
              )} />
              <Controller name="creditLink" control={form.control} render={({ field }) => (
                <Field><FieldLabel htmlFor={field.name}>Credit link</FieldLabel><Input {...field} id={field.name} type="url" placeholder="https://" /></Field>
              )} />
            </FieldGroup>
          </FieldSet>
          <Separator />
          <FieldSet>
            <FieldDescription>Ingredients</FieldDescription>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {ingredientSections.fields.map((section, index) => (
                <div key={section.id} className="space-y-3 rounded-md border p-4">
                  {ingredientSections.fields.length > 1 && <Controller name={`ingredients.${index}.name`} control={form.control} render={({ field, fieldState }) => (
                    <Field data-invalid={fieldState.invalid}>
                      <FieldLabel htmlFor={field.name}>Section title</FieldLabel>
                      <Input {...field} id={field.name} placeholder="e.g. Dressing" aria-invalid={fieldState.invalid} />
                      {fieldState.error && <FieldError errors={[fieldState.error]} />}
                    </Field>
                  )} />}
                  <Controller name={`ingredients.${index}.items`} control={form.control} render={({ field, fieldState }) => (
                    <Field data-invalid={fieldState.invalid}>
                      <FieldLabel htmlFor={field.name}>Ingredients</FieldLabel>
                      <Textarea {...field} id={field.name} placeholder="One ingredient per line" aria-invalid={fieldState.invalid} />
                      <FieldDescription>Separate ingredients with new lines.</FieldDescription>
                      {fieldState.error && <FieldError errors={[fieldState.error]} />}
                    </Field>
                  )} />
                  {ingredientSections.fields.length > 1 && <Button type="button" variant="outline" onClick={() => ingredientSections.remove(index)}>Remove section</Button>}
                </div>
              ))}
            </div>
            <Button type="button" variant="outline" onClick={() => ingredientSections.append({ name: "", items: "" })}>Add ingredient section</Button>
            {ingredientValues?.length === 1 && <FieldDescription>A section title is optional when there is only one section.</FieldDescription>}
          </FieldSet>
          <Controller name="instructions" control={form.control} render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor={field.name}>Instructions</FieldLabel>
              <Textarea {...field} id={field.name} placeholder="One step per line" aria-invalid={fieldState.invalid} />
              <FieldDescription>Separate instructions with new lines.</FieldDescription>
              {fieldState.error && <FieldError errors={[fieldState.error]} />}
            </Field>
          )} />
        </form>
      </CardContent>
      <CardFooter className="gap-3">
        <Button type="submit" form="new-recipe-form" className="grow" disabled={form.formState.isSubmitting}>
          {form.formState.isSubmitting ? "Saving…" : "Submit"}
        </Button>
        <Button type="button" onClick={() => form.reset()} variant="outline" className="grow">Reset</Button>
      </CardFooter>
    </Card>
  );
}
