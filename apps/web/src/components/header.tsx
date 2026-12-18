import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import { authClient } from "../server/auth-client";
import {Button} from "@GraceRecipe/ui/components/button";
import {Moon, Sun} from "lucide-react"
import {useTheme} from "@/components/theme-provider"

function DarkmodeButton () {
  const {theme, setTheme} = useTheme()

  return theme==="light"
      ?<Button variant="ghost" onClick={() => setTheme("dark")}><Sun className="h-[1.2rem] w-[1.2rem]"/></Button>
      :<Button variant="ghost" onClick={() => setTheme("light")}><Moon className="h-[1.2rem] w-[1.2rem]"/></Button>
}

export default function Header() {
  const links = [
    { to: "https://www.tgrace.dev", label: "Sims" },
    {to: "https://blog.tgrace.dev", label: "Blog" }
  ] as const;

  const { data: session, isPending, refetch } = authClient.useSession();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    if (!session?.user) { setIsAdmin(false); return; }
    void fetch("/api/admin-users").then((response) => setIsAdmin(response.ok)).catch(() => setIsAdmin(false));
  }, [session?.user]);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const params = new URLSearchParams(window.location.search);
    if (params.has("error")) {
      void authClient.signOut().catch(() => undefined);
      window.history.replaceState({}, "", window.location.pathname);
    }
  }, []);

  const displayName = session?.user?.name || session?.user?.email?.split("@")[0] || "";
  const isAuthenticated = Boolean(session?.user);

  const handleAuthClick = async () => {
    if (isAuthenticated) {
      setIsSubmitting(true);
      try {
        await authClient.signOut();
        await refetch();
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await authClient.signIn.social({
        provider: "google",
        callbackURL: window.location.href,
        errorCallbackURL: window.location.href,
      });

      if (response.error) {
        await authClient.signOut().catch(() => undefined);
      }
    } catch {
      await authClient.signOut().catch(() => undefined);
    } finally {
      setIsSubmitting(false);
    }
  };


  return (
    <div>
      <div className="flex flex-row items-center justify-between px-2 py-1">
        <nav className="flex gap-4 text-lg">
          <a href="https://food.tgrace.dev" className="font-semibold" aria-label="Grace Recipes home">
            Grace Recipes
          </a>
          {links.map(({ to, label }) => {
            if (to[0] === "/") {
              return (
                <Link key={to} to={to as any}>
                  {label}
                </Link>
              );
            }
            if (to[0] === "h") {
              return (
                <a key={to} href={to}>
                  {label}
                </a>
              );
            }
            return null;
          })}
          {isAuthenticated? <Link to="/newRecipe">Add</Link> : null}
          {isAuthenticated && isAdmin ? <>
            <Link to="/admin">Admin</Link>
            <Link to="/removeRecipe">Remove recipe</Link>
          </> : null}
        </nav>
        <div className="flex gap-4">
          <div className="flex items-center gap-2">
            {displayName ? <span className="text-sm">Hello, {displayName}</span> : null}
            <button
              type="button"
              onClick={handleAuthClick}
              disabled={isPending || isSubmitting}
              className="rounded border border-white/20 px-3 py-1 text-sm transition hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isPending ? "Loading..." : isAuthenticated ? "Logout" : "Login with Google"}
            </button>
          </div>
          <div className="flex gap-1">
            <DarkmodeButton />
          </div>
        </div>
      </div>
      <hr />
    </div>
  );
}
