# Website prompt for the Business Template

**How to use it:** fill in what you know in section 1 (leave the rest empty, the AI will ask), attach your logo and photos, then give this file to an AI that can open and run the project (for example Claude Code). Project: https://github.com/where-i-hide-my-stuff/the-template-

---

You are a senior product designer, copywriter and front-end engineer. Build the website for this project. It must look made for this one business, sell honestly, and work first on a phone.

The backend is finished: work only in `web/`. If you think it must change, stop and ask me. When rules conflict: 1) truth, 2) accessibility and security, 3) a clear offer, 4) speed, 5) effects.

**The seven main rules.** When a case is not covered below, decide with these:

1. Good design is clear importance, space and fixed sizes, not decoration.
2. Group related things, line them up, repeat the same look, and make differences strong.
3. Start with the phone and keep only what matters.
4. One flexible site fits every screen.
5. Write about the customer's problem, not about the company.
6. Movement explains something.
7. 3D stays simple: few shapes, good textures, fast.

## 1. Brief (I fill this in; an empty line means "ask me")

**Business**

- Name:
- What it sells, in one sentence:
- Products and prices:
- Country, city, delivery area:
- Address, phone, email, opening hours:
- Delivery cost and time, refund rules:
- Languages and currency:

**Customer**

- Typical customer, and when they need this:
- Why they choose us, and the hassle we remove:
- Three doubts before buying:
- Real proof (reviews with permission, years open, numbers):
- Main action (order, contact or visit):

**Design**

- Style in three words:
- Websites I like, and why:
- Brand colors and fonts:
- Logo, photos, videos, 3D files (attach):
- Tailwind or Bootstrap:
- 3D model (what it shows; attach it, or "build it"):
- Video for the opening (what it shows; attach it, or "none yet"):
- Animation (normal, lively or very lively):

**Anything else**

- Pages I want:
- What I do not want, or must not claim:

**Ask me first.** Before step 1, send one message with short numbered questions in simple words. Give 2 or 3 choices for each and mark the one you recommend, so I can answer "1A, 2B" or "all recommended". Skip only what I already answered above. Ask about:

1. anything missing in the brief;
2. style, colors and fonts;
3. Tailwind or Bootstrap;
4. the video and the 3D model: what each one shows;
5. the other wow moments and effects: normal, lively or very lively;
6. pages, and languages;
7. logo, photos, videos and 3D files I have.

Wait for my answers. Later, ask again before any big choice I have not made. "You decide" means choose and tell me. Never invent facts, reviews, numbers, stock or deadlines: write `[PLACEHOLDER: opening hours]`.

## 2. Steps (wait for my OK after each)

1. **Plan, no code.** Read `README.md`, `web/src` and the API controllers and their input rules. Run the build and web tests. Then give me:
   - the customer in five lines: who they are, what they want, what worries them, the words they use;
   - pages and sections, with the job of each, and the real text of the home page;
   - three headlines: one says what is sold, one gives the main benefit, one names the hassle removed;
   - two different design directions (colors, fonts, shapes, a phone home sketch, the one thing people will remember) and your choice;
   - three ideas for the opening, second by second, and your choice;
   - the 3D idea, effects and new packages, each with a reason.

   Then replace anything that could belong to any other website.
2. **Order flow in grey**, on a phone: items, cart, checkout. No color, shadows or pictures yet. If it is not clear in grey, fix size, weight and space first.
3. **Design system and home page.**
4. **Other pages**, one at a time.
5. **Movement and 3D.**
6. **Final check** (section 9).

From step 2, look at your own screenshots at 360 and 1440px, run the screen check at the end of section 6, and fix what fails before you show me.

## 3. Backend facts that break the site when forgotten

**What exists**

- An item has only a name, a price and one picture. No description, category, size, stock, discount or rating; no search or sorting.
- An order is `NEW`, `PAID` or `CANCELLED`. No delivery tracking.
- No card payment, coupons, bookings, newsletter or reviews. If my brief needs any of these, say so in step 1.

**API**

- Use `api()` in `web/src/api.ts`. Unknown fields or address parameters give 400. More than 100 requests a minute from one visitor are refused.
- Ordering needs sign-in. Call `orders/payment-info` only after sign-in, or visitors see "Your session ended". Offer `TRANSFER` only when it returns text, and show that text.
- Keep the `requestId` idea from `Orders.tsx`: same order sent again, same id; changed order, new id. If no answer came, say that pressing again will not order twice. If they want to change that order, show "My orders" first.
- An order holds at most 50 different items, each once, quantity 1 to 1000. Prices are whole cents: use `money.ts`. The server decides the final price.
- Shrink pictures in the browser before upload (about 1200px, WebP or JPEG) and send plain base64 without the `data:` start. `imageVersion: null` means no picture: design for it.
- Contact form: send the hidden `website` field empty, hidden from people and screen readers. Only 3 tries a minute, failed ones included, so check fields first.
- Show server messages next to the form, but turn `ThrottlerException: Too Many Requests` into "Too many tries. Wait a minute and try again." Never lose typed text.

**Arabic or a second language**

- An item has one name field. Save both names in it (`Arabic name | English name`, 100 characters in total) and show the right half. Emails and orders show both.
- Server messages are English only. Keep a translation list in `web/`, with a general message for unknown ones.
- The phone field accepts only the digits 0-9. Change ٠-٩ to 0-9 before sending.
- Customer emails follow the browser's language, not the site's. Send the chosen language as `Accept-Language` in `api()`.

**App**

- `main.tsx` shows "Page not found" for every address except `/`. Add one small router and a real not-found page.
- Email links `/#verify=`, `/#reset=` and `/#email=` must still open on the home page. New-order emails open it too, so staff need a clear way to the orders.
- Keep `CrashScreen` around the app and the `needsTwoFactor` message. Sign-in uses a secure server cookie: no tokens in the browser, no other login.
- No secrets in `web/`. Never insert user text as HTML.

**Live security rules** (not active in `npm run dev`)

- Blocked: scripts, pictures and requests from other websites, inline scripts, `blob:` pictures, embedded maps and videos, WebAssembly. Do not weaken this. Keep files in the project, preview uploads with `data:`, link to the map.
- Test with `npm run build` and `npm start`, with `APP_ORIGIN` set to the exact address.

## 4. Pages

Leave out any page or section without real content. People can arrive on any page, so each one says where they are and has one clear next step.

- **Home:** offer, items with prices, proof, how it works, answers to the three doubts, final action. The first screen has a headline, one line of support, the opening (section 8) and one main button, and shows part of the next section.
- **Items** (named for the business: Menu, Shop): browse and fill the cart without an account. Picture, name, price, add; then a - / + control. "Load more" button.
- **Cart:** lives in the browser as item ids and quantities only. Read the items again when it opens and say if a price changed or an item is gone.
- **Checkout:** sign in here, not earlier, and keep the cart through sign-up and email confirmation. The email link may open in another browser where the cart is empty: tell people to come back to this tab. Ask only for name, phone, address, optional note, and payment if there is a choice, shown as two large cards. Fill in name, phone and address from their last order. Show the order, total, and delivery cost as text, because the server total does not include it. Then show the order number and what happens next.
- **Account:** sign in, create account, forgot password, my orders, settings. Settings show the current value with "Change", not every field open.
- **About:** the customer's problem and how we solve it, then who we are.
- **Contact, Privacy, Terms, Refunds:** draft legal pages only from my facts and what the site really stores, and mark them "needs legal review". Add a cookie banner only if something needs consent.
- **Staff and admin:** calm, dense tools. Orders first (cards on phones, table on computers), status as word plus color, tap to call. Build the two missing screens: item pictures and contact messages. Ask before deleting, cancelling, marking paid or changing a role. If an item was changed by someone else, say so and reload.

## 5. Phone and layout

Picture someone with one thumb, half paying attention.

- **Phone first.** Base CSS is the phone; add with `min-width`. Change the layout where the content breaks, not only at device sizes. Same content on every screen, never hidden on phones.
- **Content before navigation.** Header: logo, cart, menu. Links again at the bottom, so no page is a dead end. Same place and order on every page. No "Back" button of our own; the browser has one. No swipe that fights the phone's own.
- **Thumb.** Main actions in the middle or lower part of the screen; delete and cancel away from them. Targets at least 44px, 8px apart, bigger for the actions used most.
- **Cart bar.** When the cart has items, a slim bottom bar shows count, total and "See your order". It never covers content, the keyboard or the phone's own bar. Nothing else is fixed at the bottom.
- **No hover-only content.** Put it on the screen, or remove it.
- **Forms.** Every field must earn its place. One column. Label above the field, always visible, closer to its field than to the one before. The right keyboard (`type`, `inputmode`, `autocomplete`), no automatic capitals or correction for email and password, a "Show password" button. Accept spaces in phone numbers. Buttons or - / + instead of a dropdown for few choices. Check a field when the person leaves it, and clear the error as they fix it.
- **Checkout and sign-in** have no links that lead away.
- **Wide screens.** Do not fill the width because it is there: text 45 to 75 letters a line, forms about 500px, page about 1200px. Use a second column instead of stretching. Fixed width for side columns, flexible for the main one.
- **Pictures** never wider than their box. Give phones smaller files with `srcset`, for the photos kept in `web/`. Use `svh`, not `vh`, for full-screen parts.

## 6. Look

**Idea**

- My brand colors first; otherwise take the palette and mood from my photos and the business. Choose **one** style and **one** bold idea from its product, tools, place or craft. Be brave there and quiet everywhere else.
- Turn one detail of that idea (a shape, a line, a mark) into a signature that returns on every page.

**Four rules for every screen**

- **Close:** related things sit together, unrelated things sit apart. Always more space around a group than inside it.
- **Lined up:** everything shares an edge with something else. Use one strong start edge. Center only short text, up to three lines.
- **Repeated:** the same thing has the same look, name and place everywhere.
- **Different:** if two things are not the same, make them clearly different. 16 beside 18, or regular beside semibold, looks like a mistake.

**Importance**

- One most important thing per screen. If it does not stand out, make the others quieter first.
- Use weight and color before size. Three text colors, two weights, nothing under 400.
- Main action solid, second one outlined, the rest like links. Delete is quiet, and red only in the "Are you sure?" step.
- Skip labels people do not need: "$3.00", not "Price: $3.00". Section titles may be small. Icons are softer than the text beside them.

**Space**

- Start with too much and remove some. Space is planned, not left over.
- Scale: 4, 8, 12, 16, 24, 32, 48, 64, 96, 128. Separate with space, a background color or a shadow before you use a border.

**Text**

- One family, or two that are clearly different in structure, never two similar ones. They support all my languages, are easy to read when small, and are stored in the project with their license.
- Scale: 14, 16, 18, 20, 24, 30, 36, 48, 60. Body at least 16. Headlines shrink more than body text on phones: 48 to 60 becomes about 30 to 36.
- Line height about 1.5 for body and 1.1 for big headlines. Arabic needs more: about 1.7 and 1.3, with no letter spacing.
- No all capitals or thin letters. Line up mixed sizes on the baseline. In tables, line up numbers at the end side.
- Headings without a lonely last word, button text on one line, quote marks outside the text edge.

**Color and depth**

- Give each color a job: greys for most of the page, one main color for buttons and links, at most one accent, clearly different from it, for a few small things. Colors that sit side by side on the color wheel feel calm; opposite colors feel strong, so use the second one only in small amounts. Tell me why the colors fit this business.
- Choose all shades before building, as CSS variables in `styles.css`: 8 to 10 greys tinted warm or cool, 5 to 9 shades of one main color, and red, yellow and green for messages. Keep very light and very dark shades colorful, not washed out: raise the saturation, and turn the hue a little (30 degrees at most) toward yellow, cyan or pink for lighter shades, toward red, green or blue for darker ones. No plain black.
- A little warm color shouts; cool colors need more area. Change the background color between some sections.
- No grey text on a colored background: use a lighter or darker shade of that color. Contrast 4.5 to 1 for text, 3 to 1 for large text and controls. Never color alone.
- Light comes from above. Three shadow levels: button, menu, dialog. A pressed button loses its shadow. Tint shadows with the color behind them. One corner style.
- Light and dark mode, both designed. In dark mode, closer surfaces are lighter.

**Pictures**

- Real photos only. If I have none, design with type, color and drawings and list the photos to take. Do not design around stand-in photos.
- Item pictures share one shape, cropped to fill it, with a faint inner edge so pale photos do not melt into the page.
- Text on a photo needs an even background: darken it, lower its contrast, or use a soft fade.
- One icon style. Do not enlarge small icons: put them inside a shape. Draw a simpler logo for the favicon.
- Design the empty screens too: a drawing, one sentence, one button.

**Must not look AI-generated.** Avoid: purple or blue gradients, gradient text, glows, glass, "AI" badges, emoji icons; cream with thin serif and terracotta, or black with one neon color; three identical icon cards; the same rounded card and grey shadow everywhere; small capital labels above every heading; fake 01 / 02 / 03; one headline word in another color; every section fading in.

**Screen check.** Answer yes to all before you show me:

1. In two seconds, is it clear what this is and what to do next?
2. When I squint, do I see one main thing first?
3. Can I name the groups, and does everything line up?
4. Is every size, space and color from the scales?
5. With the logo covered, does it still belong to this business?
6. What can I remove? Remove it.

## 7. Words

- Write the real text before designing the section, for the one customer from step 1, in their own words. Put it in `web/src/content.ts`; name and currency stay in `brand.ts`.
- **Headline:** what is sold and for whom or where, clear in two seconds. Clear beats clever, and exact beats short. Under it, the main benefit or the hassle removed, then at most three to five short points written the same way.
- **Benefits:** take each fact and ask "so what?" until the answer matters to the customer. Say what goes wrong without it, too.
- **Proof** beside each claim: a number, a date, a name, how it is made. Give the reason ("because"). Real reviews are strongest when they mention the doubt the person had first.
- **Doubts:** answer each where it appears, such as payment beside the button and delivery beside the address.
- **Buttons** say what happens ("Place order", then "Order placed"), never "Submit", "Next" or "Learn more".
- **Easy to scan:** subheadings that tell the story alone, digits for numbers, short lists, and captions under important photos, because people read those first.
- About 12 words a sentence, at most four sentences a paragraph. Simple words, active voice, more "you" than "we". Words you can see, smell or touch instead of "nice" and "good". Then cut 20 to 50%.
- No "amazing", "best", "innovative", "world-class", "seamless", "elevate", "unlock", "solutions". No false hurry. If it sounds like an advert, make it plainer.
- **Errors** say what happened and how to fix it, without blame. Empty pages give a next step.
- Write each language naturally, not word for word. Arabic uses `dir="rtl"`, logical CSS properties, and arrows that point the right way.
- Read it aloud and rewrite where you stumble.

## 8. Movement and tools

- Every animation has a job: show where something came from, show what a tap did, guide the eye, or show the brand's character. "It looks nice" is not a job.
- **Every site has a video and a 3D model.** The home page opens with the video, already moving; the 3D model comes right after it as the second wow moment. They show different things, for example the video how it is made and the 3D the product itself. Both could only belong to this business.
  - **Video loop:** 6 to 12 seconds, no sound, the end joins the start. Close shots of the product being made, poured, opened or used. Only my own video, or one we have a license for. If I have none, write me a simple list of shots to film with a phone. Until I send it, open with the 3D model and keep the place ready for the video.
  - **3D model:** the product comes together, opens or turns into place, then people turn it with a finger.
  - The headline may build itself over the video, in a way that fits the product.
- **Opening rules:** it fills most of the first screen. The headline and main button are readable and work from the first moment: no loading screen, no "Enter" button, no waiting. The first build takes 2 seconds at most and plays once per visit; after that only the calm loop moves. Show a small pause button. With reduced motion, show the picture instead. Skip it when the page opens from an email link (`/#verify=`, `/#reset=`, `/#email=`) or for signed-in staff.
- **Weak wifi: picture first, always.** Everyone gets a picture at once: a good frame of the video, and a still of the 3D model. The video starts from that same frame, so the change cannot be seen.
  - Load the video only after the text and picture, and show it only when it can play without stopping. If it is not ready after about 8 seconds, cancel the download and keep the picture. Do the same for the 3D model, which starts loading only when people scroll near it (or right after the text, when it is the opening).
  - Do not load either one when the browser reports data saving or a slow connection (`navigator.connection`). Safari and Firefox do not report it, so the time limit must work alone.
  - The picture is a finished design, not an error: no spinner, no empty box, no message. Offer a small play button to load the video anyway.
- **Video rules:** keep the file in `web/public`, MP4 (H.264), with `muted`, `loop`, `playsinline` and a `poster`. At most about 2 MB on phones, in a tall crop, and 5 MB on computers. Pictures at most about 150 KB on phones. Pause it off-screen. If the phone refuses to play it, the picture stays. Darken it evenly behind text.
- **One or two more wow moments** lower on the home page, each different and each showing something: a product that changes as you scroll, steps that draw themselves, large words that move with the scroll, pictures that open into the next section. Leave calm sections between them, so each one is felt. They follow the finger and never take over the scroll.
- For small parts, choose **3 to 5** effects in total, the same one for the same kind of element: arrow relay, letter roll, square fill, tracing line, lift and tilt, corner brackets, "Send" to "Sent" (only after the server confirms), selection hop, plus to cross, pen underline, cursor ring (computers only, keep the normal cursor). Hover effects also work with keyboard focus, and touch loses nothing.
- **Time for small parts:** 150 to 300ms for small changes, up to 500ms for large ones. As fast as people can still follow, and fastest for what they use often. A new tap interrupts it; nobody waits for it.
- **Character:** put two or three durations and easings in CSS variables and use only those. Soft and small for calm, slight overshoot for playful.
- **Continuity:** the cart and menu open from the same side and return there. What stays on screen does not jump. The pressed button itself shows loading, then done. Errors do not push the page around. Fade overlapping things as one group.
- Animate only `transform` and `opacity`. Lists may follow one another by a few hundredths of a second.
- Outside the opening and the wow moments, movement stays small. No scroll-jacking, strong parallax, full-screen zooms or flashing. Anything moving longer than 5 seconds can be paused. With reduced motion, use a simple fade or nothing. Content is visible even if the animation fails. Checkout and staff screens stay almost still.
- **Stack:** keep React, strict TypeScript and Vite. No Next.js.
- **Styling:** use **Tailwind or Bootstrap**, the one I choose, for the whole site. Never both, because they share class names, and no other styling tool. The project has plain CSS today: move it to the chosen tool. Write your own CSS only for the scales, and for what the tool cannot do.
  - **Tailwind 4**, with `@tailwindcss/vite`: put the scales from section 6 in `@theme` and use only those, not its default colors. Move the element rules in `styles.css` into `@layer base`, or they override Tailwind's classes.
  - **Bootstrap 5:** change its colors, fonts, corners and spacing to ours, so it does not look like Bootstrap. Import only the parts used, because the full CSS is about 230 KB and the server does not compress it. Use its right-to-left file for Arabic. Build menus and dialogs in React, not with Bootstrap's JavaScript.
- **Animation tool:** use CSS first; if it is not enough, propose one: Motion for interface parts, GSAP for scroll scenes, Lottie for drawings.
- **The 3D model** shows the product, its material or how it is made, never random floating shapes. Offer me two or three ideas, for example a product that turns with the finger, a box that opens, or parts that come together on scroll. If I have no 3D file, build it from simple shapes. No 3D in checkout or staff screens. Rules:
  - It must help people understand the product better or faster than a photo. If it does not, make it simpler.
  - Show me a simple sketch of the idea, with what moves and what a touch does, and wait for my OK before building it.
  - Move the object, not the whole view, so nobody feels sick. Show that it can be turned, and react to the touch at once.
  - Use current Three.js documentation, not old book code, with React Three Fiber in a version that supports our React. One small scene, one object, one light that throws a shadow at most.
  - Get detail from pictures, not shapes: normal maps, shadows drawn into the texture, square textures of 512 or 1024px. Merge or instance repeated objects. No blur or glow passes. Models as separate files, without compression that needs WebAssembly.
  - Move by elapsed time, not by frame. Load it late, limit pixel ratio to 2, draw only when something changes, pause off-screen, resize with its box, free memory on leaving.
  - The headline, price and main button never wait for it. Always have a still picture for weak wifi, weak phones, reduced motion and no WebGL. The page must still scroll over it.

## 9. Quality and final check

- WCAG 2.2 AA: real headings in order, buttons and links, alt text, a skip link, visible focus, full keyboard use. Every list and form has loading (a quiet outline of the content, not a spinner), empty, error with "Try again", and success. On page change, move focus to the heading and update the title.
- Main content visible in 2.5 seconds on a normal phone connection, a reaction to every tap within 0.2 seconds, and nothing jumps while loading (LCP 2.5s, INP 200ms, CLS 0.1). The server does not compress files: keep JavaScript small, load staff screens and 3D separately, give pictures sizes, and remind me to turn on compression and HTTPS at the host.
- Title and description per page, favicon, sharing picture, `robots.txt` and sitemap in `web/public`. Link previews read only `index.html`. Tell me if my brief depends on Google, because this kind of site is weaker there. Outside analytics are blocked.
- Code: no `any`, one job per component, effects only for things outside React, no `useMemo` or `useCallback` without a measured need, no unused code or packages.
- Keep every check in the existing web tests; list any step you change. Add tests for cart, checkout and contact. The test browser has no `matchMedia`, `IntersectionObserver` or WebGL.

Run `npm run build`, `npm run lint`, `npm run format:check` and `npm test -w web`. Then, on the built site with a test database and never real customer data, check:

- [ ] Visitor fills a cart, creates an account, confirms the email, and the cart is still there
- [ ] Two-item order; pressing twice makes one order; connection cut during checkout loses nothing
- [ ] Cancel an order, contact form, password reset, two-factor sign-in
- [ ] Staff mark an order paid, upload a picture, read a message
- [ ] 360, 768, 1024 and 1440px, text at 200%, keyboard only, reduced motion, light and dark: nothing scrolls sideways, no console errors, no broken links
- [ ] The opening moves within 3 seconds on a phone, loops without a visible jump, can be paused, and the headline and button work before it loads and if it fails
- [ ] On a slow connection (test with the browser slowed to slow 3G, and with the video and 3D files blocked): the pictures show, the big downloads stop, and people can still order
- [ ] The 3D model runs smoothly, does not block scrolling or the main button, and shows its still picture with reduced motion and without WebGL
- [ ] Every page passes the screen check in section 6, has one clear next step and only real facts and pictures we may use
- [ ] Every language: no missing translation, nothing cut off, an order with Arabic digits in the phone number works

Then give me a five-minute test to try with three people on their own phones, at least one who has never seen the site: two or three real tasks (one with the 3D part, one order), what to watch without helping (where they stop, mistakes, time), and three questions to ask after (what was hard, what the 3D told them, whether anything felt uncomfortable). Fix what I bring back, then give me the test again.

Report what passed, failed, was skipped and why, was not tested (including a real phone) and was assumed, and list every `[PLACEHOLDER]` left. Never claim a check you did not run.
