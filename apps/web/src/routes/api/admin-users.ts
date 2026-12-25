import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { addAllowedEmail, auth, getAllowedUsers, isAdminEmail, removeAllowedEmail } from "../../server/auth";

const emailSchema = z.object({ email: z.string().trim().email().max(254) });

export const Route = createFileRoute("/api/admin-users")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const session = await auth.api.getSession({ headers: request.headers });
        if (!session?.user || !isAdminEmail(session.user.email)) {
          return Response.json({ error: "Admin access required." }, { status: 403 });
        }
        return Response.json({ emails: getAllowedUsers().filter((email) => !isAdminEmail(email)) });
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
      DELETE: async ({ request }) => {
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

        const email = input.email.toLowerCase();
        if (isAdminEmail(email)) return Response.json({ error: "Admin emails cannot be removed here." }, { status: 400 });
        if (!getAllowedUsers().includes(email)) return Response.json({ error: "That email is not in the allowed users list." }, { status: 404 });
        await removeAllowedEmail(email);
        return Response.json({ ok: true, email });
      },
    },
  },
});
