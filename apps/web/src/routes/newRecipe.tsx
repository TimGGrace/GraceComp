import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { Controller, useForm } from "react-hook-form";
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
  ingredients: z.string().trim().min(1, "Ingredients cannot be blank."),
  instructions: z.string().trim().min(1, "Instructions cannot be blank."),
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
  const form = useForm<RecipeFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: { title: "", section: "", creditAuthor: "", creditLink: "", ingredients: "", instructions: "" },
  });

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
                  <Input {...field} id={field.name} placeholder="Recipe section" aria-invalid={fieldState.invalid} />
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
          <Controller name="ingredients" control={form.control} render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor={field.name}>Ingredients</FieldLabel>
              <Textarea {...field} id={field.name} placeholder="One ingredient per line" aria-invalid={fieldState.invalid} />
              <FieldDescription>Separate ingredients with new lines.</FieldDescription>
              {fieldState.error && <FieldError errors={[fieldState.error]} />}
            </Field>
          )} />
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
