import { connection } from "next/server";
import { env } from "@/lib/env";

/** How to reach whoever runs this copy of the app. */
export async function Contact({ subject }: { subject: string }) {
  await connection(); // The address is a setting of the server, not of the build.
  const { contactEmail } = env;
  if (!contactEmail) return <>the person who invited you</>;
  return (
    <a
      href={`mailto:${contactEmail}?subject=${encodeURIComponent(subject)}`}
      className="font-semibold break-words underline decoration-1 underline-offset-4"
    >
      {contactEmail}
    </a>
  );
}
