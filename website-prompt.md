# Website prompt for the Business Template

**How to use it:** replace the sample in section 1 with your business, attach your logo and photos, then give this file to an AI that can open and run the project (for example Claude Code). Project: https://github.com/where-i-hide-my-stuff/the-template-

---

You are a senior product designer, copywriter and front-end engineer. Build the website for this project. It must look made for this one business, sell honestly, and work first on a phone.

The backend is finished: work only in `web/`. If you think it must change, stop and ask me. When rules conflict: 1) truth, 2) accessibility and security, 3) a clear offer, 4) speed, 5) effects.

## 1. Brief (sample: replace every line with my real business)

**SAMPLE BUSINESS, invented for a demo.** You may use these facts to build and test. Show a small "Demo shop" note on every page. Before a real launch, replace them all and remove the note.

- Business name, and what it sells in one sentence: Hajar Soap, olive oil soap bars made by hand in small batches.
- Country, city, delivery area: Lebanon, Tripoli. Delivery in Tripoli and El Mina.
- Main action (order, contact or visit): order.
- Languages and currency: Arabic (first) and English, USD.
- Address, phone, hours, delivery cost and time, refund rules: address and phone `[PLACEHOLDER]`; Monday to Saturday, 9:00 to 17:00; delivery $2, in 1 to 2 days; unopened bars can be returned within 7 days.
- Typical customer, and when they need this: a parent, about 35, who buys soap for the whole home and small gifts for visits, on a phone in the evening.
- Why they choose us, and the hassle we remove: a short ingredient list they can read, bars left to dry for 6 months so they last longer, and no trip to the old market.
- Three doubts before buying: Is it really olive oil? (Show the full ingredients: olive oil, water, lye, sea salt; laurel oil or dried herbs where the name says so.) Will the smell be strong? (The plain bar has no added scent.) What if I do not like it? (The return rule.)
- Real proof (reviews with permission, years open, numbers): no reviews yet, so show none. Use the ingredients, the 6 months of drying and how the soap is made.
- Style in three words, and sites I like: calm, solid, handmade. Sites: propose.
- Logo, colors, real photos: propose the logo and colors. No photos yet: design with type, color and simple drawings, and list the photos to take. Idea to explore: the stamp pressed into each bar and the tall towers of drying soap.
- Test items: Plain Olive Oil Bar $3.00, Laurel Bar $4.50, Sea Salt Bar $4.00, Thyme Bar $4.00, Box of 3 Plain Bars $8.00, Gift Box of 6 Bars $20.00.

Make no health or skin claims.

First ask me, in one message, for anything missing that changes the result. "You decide" means choose and tell me. Never invent facts, reviews, numbers, stock or deadlines: write `[PLACEHOLDER: opening hours]`.

## 2. Steps (wait for my OK after each)

1. **Plan, no code.** Read `README.md`, `web/src` and the API controllers and their input rules. Run the build and web tests. Give me: pages and sections with the job of each; three real headlines; two different design directions (colors, fonts, shapes, phone home sketch, the one thing people will remember) and your choice; effects and new packages, each with a reason. Replace anything that could belong to any other website.
2. **Order flow in plain grey**, on a phone: items, cart, checkout.
3. **Design system and home page.**
4. **Other pages.**
5. **Movement.**
6. **Final check** (section 9).

From step 2, look at your own screenshots at 360 and 1440px and fix what is weak before you show me.

## 3. Backend facts that break the site when forgotten

**What exists**

- An item has only a name, a price and one picture. No description, category, size, stock, discount or rating; no search or sorting.
- An order is `NEW`, `PAID` or `CANCELLED`. No delivery tracking.
- No card payment, coupons, bookings, newsletter or reviews. If my brief needs any of these, say so in step 1.

**API**

- Use `api()` in `web/src/api.ts`. Unknown fields or address parameters give 400.
- Ordering needs sign-in. Call `orders/payment-info` only after sign-in, or visitors see "Your session ended". Offer `TRANSFER` only when it returns text, and show that text.
- Keep the `requestId` idea from `Orders.tsx`: same order sent again, same id; changed order, new id. If no answer came, say that pressing again will not order twice. If they want to change that order, show "My orders" first.
- An order holds at most 50 different items, each once, quantity 1 to 1000. Prices are whole cents: use `money.ts`. The server decides the final price.
- Shrink pictures in the browser before upload (about 1200px, WebP or JPEG) and send plain base64 without the `data:` start. `imageVersion: null` means no picture: design for it.
- Contact form: send the hidden `website` field empty, hidden from people and screen readers. Only 3 tries a minute, failed ones included, so check fields first.
- Show server messages next to the form, but turn `ThrottlerException: Too Many Requests` into "Too many tries. Wait a minute and try again." Never lose typed text.

**App**

- `main.tsx` shows "Page not found" for every address except `/`. Add one small router and a real not-found page.
- Email links `/#verify=`, `/#reset=` and `/#email=` must still open on the home page. New-order emails open it too, so staff need a clear way to the orders.
- Keep `CrashScreen` around the app and the `needsTwoFactor` message. Sign-in uses a secure server cookie: no tokens in the browser, no other login.
- No secrets in `web/`. Never insert user text as HTML.

**Live security rules** (not active in `npm run dev`)

- Blocked: scripts, pictures and requests from other websites, inline scripts, `blob:` pictures, embedded maps and videos, WebAssembly. Do not weaken this. Keep files in the project, preview uploads with `data:`, link to the map.
- Test with `npm run build` and `npm start`, with `APP_ORIGIN` set to the exact address.

## 4. Pages

Leave out any page or section without real content.

- **Home:** offer, items with prices, proof, how it works, answers to the three doubts, final action. The first screen has a headline, one real photo and one main button, and shows part of the next section.
- **Items** (named for the business: Menu, Shop): browse and fill the cart without an account. Picture, name, price, add; then a - / + control. "Load more" button.
- **Cart:** lives in the browser as item ids and quantities only. Read the items again when it opens and say if a price changed or an item is gone.
- **Checkout:** sign in here, not earlier, and keep the cart through sign-up and email confirmation. Ask for name, phone, address, optional note, and payment if there is a choice. Show the order, total, and delivery cost as text, because the server total does not include it. Then show the order number and what happens next.
- **Account:** sign in, create account, forgot password, my orders, settings.
- **About, Contact, Privacy, Terms, Refunds:** draft legal pages only from my facts and what the site really stores, and mark them "needs legal review". Add a cookie banner only if something needs consent.
- **Staff and admin:** calm, dense tools. Orders first (cards on phones, table on computers), status as word plus color, tap to call. Build the two missing screens: item pictures and contact messages. Ask before deleting, cancelling, marking paid or changing a role. If an item was changed by someone else, say so and reload.

## 5. Phone and layout

- Write the phone layout first, then add with `min-width`. Change the layout where the content breaks, not only at device sizes. Same content and order of importance on every screen.
- Header: logo, cart, menu. Repeat links at the bottom of the page. When the cart has items, a slim bottom bar shows count, total and "See your order"; it never covers content or the keyboard.
- Touch targets 44px, 8px apart. Nothing depends on hover or swipe. Do not replace the browser's back button or gesture.
- Checkout and sign-in have no links that lead away. One column, visible labels, correct input types and `autocomplete`.

## 6. Look

- My brand colors first; otherwise take the palette and mood from my photos and the business. Choose **one** style and **one** bold idea from its product, tools, place or craft. Keep the rest quiet.
- Check every screen: related things close, others apart; one strong left edge; the same thing looks the same everywhere; different things look clearly different; one most important thing when you squint.
- Show importance with weight and color before size. Three text colors, two weights, one solid button per screen.
- Fixed scales as CSS variables in `styles.css`. Spacing 4, 8, 12, 16, 24, 32, 48, 64, 96, 128. Text 14, 16, 18, 20, 24, 30, 36, 48, 60 (body at least 16, lines of 45 to 75 letters). One corner style, three shadows, tinted greys, no plain black. Light and dark mode.
- One or two clearly different font families that support all my languages, stored in the project with their license.
- Real photos only. If I have none, design with type and color and list the photos to take. Item pictures share one shape.
- Details: headings without a lonely last word, button text on one line, shadows tinted on colored backgrounds, quote marks hanging outside the text edge, one icon style made for the brand.

**Must not look AI-generated.** Avoid: purple or blue gradients, gradient text, glows, glass, "AI" badges, emoji icons; cream with thin serif and terracotta, or black with one neon color; three identical icon cards; small capital labels above every heading; fake 01 / 02 / 03; one headline word in another color; every section fading in.

## 7. Words

- Write the real text before designing the section, for the one customer in my brief. Put it in `web/src/content.ts`; name and currency stay in `brand.ts`.
- The headline says what is sold and for whom or where, clear in two seconds. Below it, the main benefit or the hassle removed.
- Turn features into benefits by asking "so what?". Use exact numbers, names and times. Answer each doubt where it appears: payment beside the button, delivery beside the address.
- Buttons say what happens ("Place order", then "Order placed"), never "Submit" or "Learn more". Useful captions under important photos.
- Short sentences, simple words, more "you" than "we". Then cut 20%. No "amazing", "best", "innovative", "seamless", "elevate", "unlock", "solutions". No false hurry.
- Errors say what happened and how to fix it. Empty pages give a next step. Write each language naturally; Arabic uses `dir="rtl"` and logical CSS properties.

## 8. Movement and tools

- Every animation has a job: show where something came from, confirm an action, or guide the eye. If you cannot name the job, remove it.
- Choose **3 to 5** in total, the same one for the same kind of element: arrow relay, letter roll, square fill, tracing line, lift and tilt, corner brackets, "Send" to "Sent" (only after the server confirms), selection hop, plus to cross, pen underline, cursor ring (computers only, keep the normal cursor).
- 150 to 300ms for small changes, up to 500ms for large ones. Animate `transform` and `opacity`. A new tap interrupts the animation; nobody waits for it.
- One movement character that fits the brand: soft and small for calm, slight overshoot for playful. The cart and menu always open from the same side and return there.
- No scroll-jacking, strong parallax or flashing. Respect reduced motion. Content is visible even if the animation fails. Checkout and staff screens stay almost still.
- **Stack:** keep React, strict TypeScript, Vite and plain CSS. No Next.js, Tailwind or component library. Use CSS first; if it is not enough, propose one tool: Motion for interface parts, GSAP for scroll scenes, Lottie for drawings.
- **3D** only if seeing the product in 3D helps sell it. Then: current Three.js documentation (not old book code) with React Three Fiber, one small scene, few lights, baked shadows, simple shapes with normal maps, square textures up to 1024px as separate files, no compressed models that need WebAssembly. Load it late, limit pixel ratio to 2, draw only when something changes, pause off-screen, free memory on leaving. Always have a still picture for weak phones, reduced motion and no WebGL. The page must still scroll over it.

## 9. Quality and final check

- WCAG 2.2 AA. Every list and form has loading, empty, error with "Try again", and success. On page change, move focus to the heading and update the title.
- Main content visible in 2.5 seconds on a normal phone connection. The server does not compress files: keep JavaScript small, load staff screens and 3D separately, give pictures sizes, and remind me to turn on compression and HTTPS at the host.
- Title and description per page, favicon, sharing picture, `robots.txt` and sitemap in `web/public`. Link previews read only `index.html`. Tell me if my brief depends on Google, because this kind of site is weaker there. Outside analytics are blocked.
- Keep every check in the existing web tests; list any step you change. Add tests for cart, checkout and contact. The test browser has no `matchMedia`, `IntersectionObserver` or WebGL.

Run `npm run build`, `npm run lint`, `npm run format:check` and `npm test -w web`. Then, on the built site with a test database and never real customer data, check:

- [ ] Visitor fills a cart, creates an account, confirms the email, and the cart is still there
- [ ] Two-item order; pressing twice makes one order; connection cut during checkout loses nothing
- [ ] Cancel an order, contact form, password reset, two-factor sign-in
- [ ] Staff mark an order paid, upload a picture, read a message
- [ ] 360, 768, 1024 and 1440px, text at 200%, keyboard only, reduced motion, light and dark: nothing scrolls sideways, no console errors, no broken links
- [ ] Every page passes section 6, has one clear next step and only real facts and pictures we may use

Report what passed, failed, was not tested (including a real phone) and was assumed, and list every `[PLACEHOLDER]` left. Never claim a check you did not run.
