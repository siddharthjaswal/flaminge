import type { Metadata } from "next";
import { Suspense } from "react";
import { screenTitle } from "@/components/button";
import { Loading } from "@/components/logo";
import { Photo } from "@/components/photo";
import { ThemeSwitch } from "@/components/theme";
import { requireSession } from "@/lib/auth";
import { BodyPhotoForm, DeleteEverything, RemoveGarment, SignOut } from "./forms";

export const metadata: Metadata = { title: "You" };

export default function YouPage() {
  return (
    <div className="mx-auto mt-6 w-full max-w-md px-5">
      <h1 className={screenTitle}>Your photo</h1>
      <Suspense fallback={<Loading label="Finding your photo" />}>
        <You />
      </Suspense>
    </div>
  );
}

async function You() {
  const { closet, email } = await requireSession();
  const [photo, garments] = await Promise.all([closet.bodyPhotoUrl(), closet.garments()]);
  return (
    <>
      {photo ? (
        <>
          <div className="mt-6 bg-card p-2">
            <Photo src={photo} alt="Your current photo" className="max-h-[60vh] w-full object-contain" />
          </div>
          <details className="mt-4">
            <summary className="min-h-11 font-bold">Use a different photo</summary>
            <BodyPhotoForm />
          </details>
        </>
      ) : (
        <BodyPhotoForm />
      )}

      {garments.length > 0 && (
        <section className="mt-12">
          <h2 className="text-xl font-extrabold">Everything in your closet</h2>
          <ul className="mt-4 flex flex-col gap-1">
            {garments.map((g) => (
              <li key={g.id} className="flex items-center gap-4 bg-panel p-2 pr-4">
                <Photo src={g.imageUrl} alt="" className="h-16 w-13 object-cover" />
                <span className="min-w-0 flex-1 truncate">{g.name}</span>
                <RemoveGarment id={g.id} name={g.name} />
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mt-12">
        <h2 className="mb-4 text-xl font-extrabold">Theme</h2>
        <ThemeSwitch />
      </section>

      {email && (
        <section className="mt-12">
          <h2 className="text-xl font-extrabold">Account</h2>
          <p className="mt-2 break-words">Signed in as {email}</p>
          <SignOut />
        </section>
      )}

      {(email || photo || garments.length > 0) && (
        <section className="mt-12">
          <h2 className="text-xl font-extrabold">Delete everything</h2>
          <p className="mt-2 mb-2">
            Removes your account, photo, clothes and looks straight away, and from our backups within 14 days. This
            can&rsquo;t be undone.
          </p>
          <DeleteEverything />
        </section>
      )}
    </>
  );
}
