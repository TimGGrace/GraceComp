import { Link } from "@tanstack/react-router";
import type { CSSProperties } from "react";
import { useEffect, useState } from "react";

import { authClient } from "../server/auth-client";
import {Button} from "@GraceRecipe/ui/components/button";
import {Moon, Snowflake, Sun} from "lucide-react"
import {useTheme} from "@/components/theme-provider"

function DarkmodeButton () {
  const {theme, setTheme} = useTheme()

  return theme==="light"
      ?<Button variant="ghost" onClick={() => setTheme("dark")}><Sun className="h-[1.2rem] w-[1.2rem]"/></Button>
      :<Button variant="ghost" onClick={() => setTheme("light")}><Moon className="h-[1.2rem] w-[1.2rem]"/></Button>
}

function Snowfall({ active }: { active: boolean }) {
  if (!active) return null;

  return (
    <div className="snowfall" aria-hidden="true">
      {Array.from({ length: 44 }, (_, index) => (
        <Snowflake
          className="snowfall__flake"
          key={index}
          style={{
            "--flake-left": `${(index * 37 + 11) % 100}%`,
            "--flake-delay": `${-((index * 7) % 18)}s`,
            "--flake-duration": `${12 + ((index * 13) % 12)}s`,
            "--flake-size": `${10 + ((index * 5) % 15)}px`,
            "--flake-drift": `${((index * 19) % 81) - 40}px`,
          } as CSSProperties}
        />
      ))}
    </div>
  );
}

export default function Header() {
  const links = [
    { to: "https://www.tgrace.dev", label: "Sims" },
    {to: "https://blog.tgrace.dev", label: "Blog" }
  ] as const;

  const { data: session, isPending, refetch } = authClient.useSession();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [snowfallActive, setSnowfallActive] = useState(false);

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
          {isAuthenticated? <Link to="/editRecipe">Edit</Link> : null}
          {isAuthenticated && isAdmin ? <>
            <Link to="/admin">Admin</Link>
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
            <Button
              variant="ghost"
              type="button"
              aria-label={snowfallActive ? "Turn snowfall off" : "Turn snowfall on"}
              aria-pressed={snowfallActive}
              title={snowfallActive ? "Turn snowfall off" : "Turn snowfall on"}
              onClick={() => setSnowfallActive((active) => !active)}
            >
              <Snowflake className="h-[1.2rem] w-[1.2rem]" />
            </Button>
          </div>
        </div>
      </div>
      <hr />
      <Snowfall active={snowfallActive} />
    </div>
  );
}
