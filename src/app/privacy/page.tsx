import type { Metadata } from "next";
import { Suspense } from "react";
import { Contact } from "@/components/contact";
import { list, Part, PublicPage } from "@/components/public-page";
import { APP_NAME } from "@/lib/app";

export const metadata: Metadata = { title: "Privacy" };

/**
 * Everything here has to be true of the code and the server. When one of these changes, so does this page:
 * what goes to Google (src/lib/gemini.ts) and to OpenAI (src/lib/sunburst.ts), what friends see (src/lib/closet.ts), how long backups are kept
 * (deploy/backup.sh), and where the server is.
 */
export default function PrivacyPage() {
  return (
    <PublicPage title="Your privacy" changed="31 December 2026">
        <ul className="mt-6 flex flex-col gap-3 bg-panel p-5 text-lg">
          <li>Your photos are private. Only you can see them, unless you show someone a look or join a look together.</li>
          <li>To cut out and dress photos, we send them to Google&rsquo;s AI. If you allow it, OpenAI makes your looks, through a company called fal. Your photos go nowhere else.</li>
          <li>There are no adverts, nobody follows you around the web, and we don&rsquo;t sell anything about you.</li>
          <li>You can delete everything yourself, at any time, on the You tab.</li>
        </ul>

        <Part title="What we keep">
          <ul className={list}>
            <li>Your name and email address, from your Google account. We don&rsquo;t keep your Google picture.
              Google&rsquo;s proof that it&rsquo;s you is stored scrambled.</li>
            <li>The photo of you, and the version with its background removed.</li>
            <li>Your measurements, if you add them. They stay on our server, except your height, which goes to Google
              when you make a look together, so everyone stands at the right height.</li>
            <li>Photos of your clothes and wishes, with their names, colours, brands, sizes and shop links.</li>
            <li>The looks and outfit ideas made for you, and anything you typed about an occasion.</li>
            <li>What you wore on which day and what a piece cost, if you note them. Friends don&rsquo;t see either.</li>
            <li>Who you share closets with, who can see each look, which looks you loved, which suggestions you turned down, what&rsquo;s in your suitcase, and any looks together or events.</li>
            <li>When you signed in and the kind of browser you used, so you stay signed in.</li>
            <li>Which days you opened the app, and any errors you ran into. We delete these after 90 days.</li>
          </ul>
          <p>
            Photos often carry hidden details, such as where they were taken. We remove those before saving. Our server
            also notes the internet address of each visit, to keep it safe, and deletes those notes after about 14 days.
          </p>
        </Part>

        <Part title="What goes to Google">
          <p>
            We use Google&rsquo;s Gemini AI to check photos are suitable, read the colour and brand of clothes, cut
            things out, make looks, and draw them again in other poses or as stickers. It gets the photos needed for each of those. For outfit ideas it gets the names
            of your clothes and what you said about the occasion. We don&rsquo;t send your name or email with any of it.
          </p>
          <p>
            When you take clothes from a selfie, Google gets the selfie. We don&rsquo;t save it: we keep only the pictures
            of the clothes. The first photo of you is used for this too, to hang up what you&rsquo;re wearing in it. For a look together, Google gets the photo and chosen clothes of each person who said yes.
          </p>
          <p>
            Google&rsquo;s terms for the paid service we use say it doesn&rsquo;t use this to improve its products. It
            does keep it for 55 days to look for misuse, and its staff can look at anything flagged. Google may handle it
            in any country where it has facilities.
          </p>
          <p>Google also signs you in. When you paste a shop link, our server opens that page, not your phone.</p>
        </Part>

        <Part title="What goes to fal and OpenAI, if you allow it">
          <p>
            OpenAI&rsquo;s picture AI can make your looks and draw them again in other poses or as stickers. We reach it through fal, a company
            in the USA that runs AI models for others. They get your photo or the look, and the photos of the clothes in
            it, including a friend&rsquo;s if you try theirs on. We don&rsquo;t send your name or email.
          </p>
          <p>
            We only do this if you agreed to it when you added your photo, or ticked it on the You tab. Untick it there and
            Google makes your looks instead. Looks together always go to Google.
          </p>
          <p>
            We tell fal not to keep the photos or the picture it sends back, and to delete within an hour any file it needs on the way. Its
            terms let it use data about how its service is used, which can be drawn from what we send, to improve its own
            products. OpenAI says it doesn&rsquo;t train its AI on what comes in this way, and keeps it for up to 30 days to
            look for misuse, or longer if something is flagged or the law requires it. Its staff and contractors can look at it then. Both
            companies, and those they hire, may handle it in the USA and other countries.
          </p>
          <p>
            For a few hours on 31 December 2026, Meta&rsquo;s AI did this instead, for anyone who ticked a box saying so. Nothing goes to Meta any more.
          </p>
        </Part>

        <Part title="If you buy a pack">
          <p>
            You pay on a page run by Razorpay, a payment company in India. What you type there, such as your phone number and
            UPI or card details, goes to Razorpay and not to us. We tell it which pack you chose, and not who you are. It tells us
            whether you paid.
          </p>
          <p>
            We keep which pack you bought, when, what it cost and Razorpay&rsquo;s number for the payment. If you delete your
            account we keep that record without your name, because tax law asks for records of sales. Razorpay keeps its own.
          </p>
        </Part>

        <Part title="Who can see what">
          <ul className={list}>
            <li>
              <strong className="font-semibold">Everyone else:</strong> nothing, unless you make a link to a look. Then
              anyone with that link sees the picture and what you&rsquo;re wearing, but not your name. You can switch
              the link off. The same goes for a vote, which ends by itself after a week.
            </li>
            <li>
              <strong className="font-semibold">People you share closets with:</strong> your first name, clothes and
              wishlist. A piece that hasn&rsquo;t been cut out shows the photo you took of it. Never photos of you, or
              your looks, unless you choose to show them a look. You choose for each look, and can take it back.
              They can try your clothes on their own photo and ask to borrow them, using a copy of the cut-out. Those
              copies go when you delete the piece, stop sharing or leave. A look they made with it is a picture of them, so they
              keep that, and can show it to their friends in the app. It can&rsquo;t be sent as a sticker or a public link unless you lent it. If you lend them something, people at an event they wear it to see it too.
            </li>
            <li>
              <strong className="font-semibold">People at an event you joined:</strong> your first name, and the clothes you
              picked for that event. Not the rest of your closet, your photo or your looks.
            </li>
            <li>
              <strong className="font-semibold">People in a look together:</strong> the picture with all of you in it.
              Nobody is added without saying yes, and anyone in it can delete it for everyone.
            </li>
            <li>
              <strong className="font-semibold">Whoever runs {APP_NAME}:</strong> sees your name, email, when you
              joined, which days you came, and how many clothes, looks and AI pictures you have, and whether you bought any. Not your photos, or what
              your clothes are. They could open the server&rsquo;s files, and do so only to fix a problem or if the law
              requires it.
            </li>
          </ul>
          <p>A sticker you or someone in a look together sends, or a look someone has saved, is out of our hands after that.</p>
        </Part>

        <Part title="Where it is and how long we keep it">
          <p>
            Everything is on our own server in Helsinki, Finland. We keep it until you delete it. Deleting works straight
            away in the app. Our backups forget it within 14 days, Google within 55 days of when it was sent, and
            OpenAI within about 30.
          </p>
        </Part>

        <Part title="Only for adults, and only your own photos">
          <p>
            You must be 18 or over, and the photo has to be of you. An AI checks each new photo and refuses ones with
            children, nudity, swimwear or more than one person. Refused photos aren&rsquo;t saved. It can make mistakes,
            so tell us if it got yours wrong.
          </p>
        </Part>

        <Part title="Cookies">
          <p>
            One to keep you signed in, and one that lasts a few minutes while Google signs you in. Your theme and backdrop are remembered in your browser and never
            sent to us. If you vote on someone&rsquo;s looks, a random number is kept in your browser for a week so you
            vote once.
          </p>
        </Part>

        <Part title="Your rights, and how to reach us">
          <p>
            You can ask for a copy of what we hold, ask us to correct or delete it, or object to how we use it. If
            you&rsquo;re unhappy with our answer, you can complain to the data protection authority where you live.
          </p>
          <p>
            For any of this, or to report a look that shouldn&rsquo;t be here, contact{" "}
            <Suspense fallback="us">
              <Contact subject={`${APP_NAME} privacy`} />
            </Suspense>
            . {APP_NAME} is still being tested. If what we do with your data changes, we&rsquo;ll change this
            page first.
          </p>
        </Part>
    </PublicPage>
  );
}
