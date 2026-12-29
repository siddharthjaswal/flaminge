import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { screenTitle } from "@/components/button";
import { Loading } from "@/components/logo";
import { requireSession } from "@/lib/auth";
import { isUuid } from "@/lib/uuid";
import { EditEvent } from "./edit-event";

export const metadata: Metadata = { title: "Change the plan" };

export default function EditEventPage({ params }: PageProps<"/events/[id]/edit">) {
  return (
    <div className="mx-auto mt-6 w-full max-w-2xl px-5 lg:mt-8 lg:px-8">
      <h1 className={screenTitle}>Change the plan</h1>
      <Suspense fallback={<Loading label="Finding the plan" />}>
        <Plan params={params} />
      </Suspense>
    </div>
  );
}

async function Plan({ params }: Pick<PageProps<"/events/[id]/edit">, "params">) {
  const { id } = await params;
  const { closet } = await requireSession();
  const room = isUuid(id) ? await closet.eventRoom(id) : null;
  if (!room?.isMine) notFound();
  return (
    <EditEvent
      // This page stays alive after they leave it. Parts saved since need their ids, or saving again would replace them.
      key={JSON.stringify([room.name, room.parts.map(({ id, name, day, occasion }) => [id, name, day, occasion])])}
      id={id}
      name={room.name}
      parts={room.parts.map(({ id, name, day, occasion, outfits }) => ({ id, name, day, occasion, picked: outfits.length }))}
    />
  );
}
