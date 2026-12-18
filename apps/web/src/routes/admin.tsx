import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@GraceRecipe/ui/components/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@GraceRecipe/ui/components/card";
import { Input } from "@GraceRecipe/ui/components/input";
import { authClient } from "../server/auth-client";
import Loader from "../components/loader";

export const Route = createFileRoute("/admin")({ component: AdminPage });

function AdminPage() {
  const { data: session, isPending } = authClient.useSession();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (isPending) return;
    if (!session?.user) void navigate({ to: "/", replace: true });
    else void fetch("/api/admin-users", { method: "GET" }).then((response) => {
      if (response.status === 403) void navigate({ to: "/", replace: true });
    });
  }, [isPending, navigate, session?.user]);

  if (isPending || !session?.user) return <Loader />;

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    try {
      const response = await fetch("/api/admin-users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Could not add email.");
      toast.success("Email added to allowed users.");
      setEmail("");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not add email.");
    } finally {
      setSaving(false);
    }
  };

  return <main id="display-area" className="p-4">
    <Card className="mx-auto max-w-xl">
      <CardHeader><CardTitle>Manage allowed users</CardTitle><CardDescription>Add an email address that can sign in to Grace Recipes.</CardDescription></CardHeader>
      <CardContent><form onSubmit={submit} className="flex flex-col gap-4 sm:flex-row">
        <Input type="email" required maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} placeholder="name@example.com" aria-label="Email address" />
        <Button type="submit" disabled={saving}>{saving ? "Adding…" : "Add email"}</Button>
      </form></CardContent>
    </Card>
  </main>;
}
