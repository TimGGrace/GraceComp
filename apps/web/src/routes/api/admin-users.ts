import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { addAllowedEmail, auth, isAdminEmail } from "../../server/auth";

const emailSchema = z.object({ email: z.string().trim().email().max(254) });

export const Route = createFileRoute("/api/admin-users")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const session = await auth.api.getSession({ headers: request.headers });
        return new Response(null, { status: session?.user && isAdminEmail(session.user.email) ? 204 : 403 });
      },
      POST: async ({ request }) => {
        const session = await auth.api.getSession({ headers: request.headers });
        if (!session?.user || !isAdminEmail(session.user.email)) {
          return Response.json({ error: "Admin access required." }, { status: 403 });
        }

        let input: z.infer<typeof emailSchema>;
        try {
          input = emailSchema.parse(await request.json());
        } catch {
          return Response.json({ error: "Enter a valid email address." }, { status: 400 });
        }

        await addAllowedEmail(input.email.toLowerCase());
        return Response.json({ ok: true, email: input.email.toLowerCase() });
      },
    },
  },
});
