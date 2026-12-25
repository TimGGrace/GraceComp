import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import Loader from "../components/loader";

export const Route = createFileRoute("/removeRecipe")({ component: LegacyRemoveRecipePage });

function LegacyRemoveRecipePage() {
  const navigate = useNavigate();
  useEffect(() => { void navigate({ to: "/admin", replace: true }); }, [navigate]);
  return <Loader />;
}
