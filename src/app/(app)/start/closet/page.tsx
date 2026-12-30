import type { Metadata } from "next";
import Link from "next/link";
import { SampleCloset } from "@/app/welcome/sample-closet";
import { primaryButton, quietButton, screenTitle } from "@/components/button";

export const metadata: Metadata = { title: "Look around" };

/** For someone who isn't ready to add a photo: a closet that already has something in it. Nothing here costs anything. */
export default function LookAroundPage() {
  return (
    <div className="mx-auto w-full max-w-5xl lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] lg:gap-14 lg:px-8">
      <div className="px-5 pt-4 pb-5 lg:px-0 lg:pt-10">
        <h1 className={screenTitle}>Have a play</h1>
        <p className="mt-3 max-w-md text-lg">This closet is a sample, so you can&rsquo;t break anything. Change the clothes, or have an outfit picked for you.</p>
        <div className="mt-6 hidden lg:block">
          <Next />
        </div>
      </div>
      <SampleCloset canDress />
      <div className="px-5 pt-6 lg:hidden">
        <Next />
      </div>
    </div>
  );
}

const Next = () => (
  <>
    <Link href="/start" className={primaryButton}>
      Now with me in it
    </Link>
    <Link href="/add" className={`${quietButton} mt-2 inline-flex items-center`}>
      Start with my clothes
    </Link>
  </>
);
