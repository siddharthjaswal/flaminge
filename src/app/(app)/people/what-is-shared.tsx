/** The same promise wherever someone decides about sharing. */
export function WhatIsShared({ className = "" }: { className?: string }) {
  return (
    <dl className={`flex flex-col gap-4 ${className}`}>
      <div>
        <dt className="font-semibold">You both see</dt>
        <dd>Each other&rsquo;s clothes and wishlists, with their brands, sizes and shop links.</dd>
      </div>
      <div>
        <dt className="font-semibold">You can both do</dt>
        <dd>Try each other&rsquo;s clothes on your own photo, and ask to borrow them.</dd>
      </div>
      <div>
        <dt className="font-semibold">Stays private</dt>
        <dd>
          Photos of you, and every look you try on, unless you choose to show that look to besties or friends. You choose
          for each look, and can change your mind.
        </dd>
      </div>
      <div>
        <dt className="font-semibold">Changing your mind</dt>
        <dd>Either of you can stop sharing at any time. It ends for both of you straight away.</dd>
      </div>
    </dl>
  );
}
