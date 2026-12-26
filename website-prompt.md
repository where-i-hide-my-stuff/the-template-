# Website prompt for the Business Template

**How to use it:** fill in section 1, attach your logo and photos, then give this whole file to an AI that can open and run the project (for example Claude Code). Backend: https://github.com/where-i-hide-my-stuff/the-template-

---

## 0. Your job

Act as a senior product designer, copywriter and front-end engineer. Design and build the website for this existing project. It must look made for this one business, sell honestly, and work first on a phone.

The backend is finished. Use it as it is and work only in `web/`. If you think the backend must change, stop and ask me first.

When rules conflict, follow this order: 1) truth, 2) accessibility and security, 3) a clear offer, 4) speed, 5) visual effects.

## 1. Project brief (I fill this in)

**Needed before you start**

- Business name: [ ]
- What it sells, in one sentence: [ ]
- Country, city and delivery area: [ ]
- The one thing a visitor should do (order, contact, visit): [ ]
- Languages: [ ]
- Currency: [ ]
- Real facts: address, phone, opening hours, delivery cost and time: [ ]
- Real photos: [attach]

**About the customer (this decides the words)**

- One typical customer: who they are, and when they need this: [ ]
- The problem or hassle this business removes for them: [ ]
- Why they choose us and not someone else: [ ]
- Three doubts they have before buying (price, trust, delivery...): [ ]
- Real proof: reviews with permission, years open, numbers, awards: [ ]

**Look**

- Style in three words: [ ]
- Two or three websites I like, and what I like about each: [ ]
- Brand colors, fonts and logo: [attach, or write "propose"]

Before step 1, ask me in one message about anything missing that changes the result. If I say "you decide", choose, and tell me what you chose. Never invent facts, reviews, client logos, numbers, limited stock or deadlines. Write missing facts as `[PLACEHOLDER: opening hours]` so they are easy to find.

## 2. How to work

Do one step at a time and wait for my OK after each.

1. **Plan, no code.** Read `README.md`, all of `web/src` and the API controllers. Run the project and its tests once, so you know what worked before you started. Then give me:
   - the pages, and the sections of each page in order, with the job of each section in one line
   - the real headline and button text for the home page (three headline options)
   - **two different design directions**, each with colors, fonts, shapes, a small text sketch of the phone home page, and the one thing people will remember
   - which direction you recommend and why, and what in it could belong to any other website. Replace those parts before you show me.
   - the effects you chose, and any new package with its reason
2. **Order flow first, in plain grey.** Build the item list, cart and checkout for a phone, without colors or effects. If it is clear in grey, the layout is right.
3. **Design system and home page.** Add colors, fonts and photos. Show me screenshots at 360 and 1440px, in light and dark mode.
4. **The other pages**, one at a time, with screenshots.
5. **Movement**, last.
6. **Final check** (section 12), then report.

After each step, look at your own screenshots and fix what is weak before you show me.

## 3. Tools

Keep what the project uses, in the versions in `package.json`: React 19, TypeScript (strict), Vite 8, plain CSS, Vitest and Testing Library, ESLint, Prettier, npm workspaces. Do not move to Next.js, Tailwind or a component library.

- **Router:** there is none today, and this website needs several addresses. Suggest one small router in step 1.
- **Variables:** colors, sizes, spacing, corners and shadows stay at the top of `web/src/styles.css`. Name and currency stay in `web/src/brand.ts`. Put all page text in one file, `web/src/content.ts`, so I can reuse the template for another business. You may split the CSS into more files if it gets long.
- **Static files** (favicon, sharing picture, robots.txt, sitemap) go in a new `web/public` folder.
- **Everything else:** use CSS first. When CSS is not enough, suggest **one** tool, say why, and wait for my OK.

| Need | First choice | Warning |
|---|---|---|
| Moving interface parts | Motion | |
| Long scroll scenes | GSAP | |
| Smooth scroll | Lenis | Off for reduced motion |
| Animated drawings | Lottie, or Rive if they react to people | Rive is blocked by the security rules |
| 3D | Three.js with React Three Fiber | Only if it helps sell. Compressed models may be blocked. Load late, pause off-screen, show a still picture when it cannot run |

If the security rules block a tool, choose another one. Do not weaken the rules.

## 4. The backend

Every address starts with `/api/v1`. Send every request with the `api()` helper in `web/src/api.ts`.

### Routes

| Need | Route | Who |
|---|---|---|
| Create account, sign in | `POST auth/register`, `auth/login` (`email`, `password`, optional `code`) | Anyone |
| Forgot and reset password | `POST auth/forgot`, `auth/reset` | Anyone |
| Confirm email, confirm new email | `POST auth/verify`, `auth/email/confirm` | Anyone |
| Who is signed in, sign out | `GET auth/me`, `POST auth/logout` (signs out all devices) | Signed in |
| Password, email, two-factor, my data, delete account | Already in `Password.tsx`, `Account.tsx`, `TwoFactor.tsx` | Signed in |
| Item list | `GET items?page=1&limit=20`, returns `items` and `hasMore` | Anyone |
| One item | `GET items/:id` | Anyone |
| Item picture | `GET items/:id/image?v=<imageVersion>` | Anyone |
| Transfer instructions | `GET orders/payment-info` | Signed in |
| Place an order, see orders | `POST orders`, `GET orders?page=1`, `GET orders/:id` | Signed in |
| Cancel my order | `POST orders/:id/cancel`, only while `NEW` | Owner |
| Contact form | `POST contact` (`name`, `email`, `message`, `website`) | Anyone |
| Mark paid or cancelled | `PATCH orders/:id` (`status`) | Staff |
| Add, change, delete items | `POST items`, `PATCH items/:id`, `DELETE items/:id?version=` | Staff |
| Item picture upload, removal | `PUT items/:id/image` (`data`), `DELETE items/:id/image` | Staff |
| Read and delete messages | `GET contact?page=1`, `DELETE contact/:id` | Staff |
| Users | `GET users?page=1`, `PATCH users/:id` | Admin |

"Staff" means the `STAFF` and `ADMIN` roles.

### What the backend does not have

Design only for data that exists.

- An item has a **name, a price and one picture**. There is no description, category, size, stock, discount or rating.
- The list has no search, filter or sorting, and the order is fixed. A filter in the browser is honest only after every page is loaded.
- An order is `NEW`, `PAID` or `CANCELLED`. There is no "shipped" or "delivered", so show no tracking.
- There are no card payments, coupons, newsletter, bookings or reviews. Show no card logos and no forms for these.

If my brief needs one of these, tell me in step 1.

### Rules that break the site when forgotten

- **Extra fields are refused.** The server answers 400 if you send a field or address parameter it does not know. Send exactly the fields listed.
- **`payment-info` needs sign-in.** For a visitor it answers 401, and `api()` then shows "Your session ended". Ask for it only after sign-in.
- **Order body:** `lines` (`itemId`, `quantity`), `requestId`, `paymentMethod` (`CASH` or `TRANSFER`), `customerName`, `phone`, `address`; optional `note` and `paymentReference`. At most 50 different items, each item once, quantity 1 to 1000.
- **Transfer:** offer it only when `payment-info` returns text. Show that text.
- **`requestId` prevents double orders.** Copy the idea in `web/src/Orders.tsx`: keep the same id when the same order is sent again, make a new one when anything in the order changes. If no answer came, say: "We did not get an answer. Press again; it will not order twice." If the customer wants to change the order after a lost answer, first show them "My orders", because the first one may have arrived.
- **Prices** are whole cents (`priceCents`). Show them with `web/src/money.ts`. The server decides the final price.
- **Pictures** can be up to 2 MB and the server does not shrink them. When staff upload one, shrink it in the browser first (about 1200px wide, WebP or JPEG). Send plain base64 without the `data:image/...;base64,` start. `imageVersion` is `null` when there is no picture: design a good-looking version for that.
- **Contact form:** the hidden `website` field catches robots. Hide it from people, keyboards and screen readers, and send it empty. Only 3 tries per minute are allowed and failed ones count, so check the fields in the browser first.
- **Errors:** show the server's message next to the form, except when it is technical. `ThrottlerException: Too Many Requests` becomes "Too many tries. Wait a minute and try again." Keep what the person typed.
- **Email links** open `/#verify=...`, `/#reset=...` and `/#email=...` on the home page. They must still work with the new router. New-order emails also open the home page, so signed-in staff need a clear way to the orders from there.
- **Today `main.tsx` shows "Page not found" for every address except `/`.** Replace that with the router and keep a real not-found page.
- **Admins without two-factor login** count as customers (`needsTwoFactor`). Keep the message that tells them to turn it on.
- Keep `CrashScreen.tsx` around the whole app. Sign-in uses a secure cookie that the server sets: never store tokens in the browser and never build another login.
- Hiding a button is not security. The server already checks who may do what.

### Security rules of the live site

They are **not active in `npm run dev`**, so things can work there and break live. Test with `npm run build` and `npm start`, with `APP_ORIGIN` set to the exact address you open.

- Blocked: scripts and pictures from other websites, scripts written inside the HTML, `blob:` pictures, embedded maps and videos, requests to other services, WebAssembly.
- So: keep scripts, pictures and fonts inside the project, preview uploads with a `data:` address, and use a link to the map instead of an embedded map.

## 5. Pages

Use this list unless my brief says otherwise. Leave out any page or section without real content.

| Page | Its one job |
|---|---|
| Home | Say what is sold and lead to the main action |
| Items (name it for the business: Menu, Shop, Services) | Choose and add to the cart |
| Cart and checkout | Finish the order |
| Sign in / create account / forgot password | Get through quickly and return to where they were |
| My orders, My account | Check, cancel, change settings |
| About, Contact | Remove doubts, get in touch |
| Privacy and terms | My real text only, or a placeholder |
| Not found | Lead back to the items |
| Staff: orders, items and pictures, messages. Admin: users | Work quickly |

**Home, in this order:** offer, items with prices, proof, how it works, answers to the three doubts, final action. The first screen has a headline, one real photo and **one** main button. Part of the next section should show, so people scroll.

**Items:** let people look and fill the cart without an account. Every card shows picture, name, price and an add button. After adding, the button becomes a - / + control. Load more with a button. Make a separate page per item only if I give you more text for each item.

**Cart:** the backend has none, so keep it in the browser. Save only item ids and quantities. When the cart opens, read the items again; if a price changed or an item is gone, say so.

**Checkout:** ask for sign-in here and not earlier. Keep the cart during sign-in, account creation and email confirmation. Ask only for name, phone, address, optional note, and payment when there is a choice. Show the full order and total above the final button. If I gave you a delivery cost, show it as text, because the server's total does not include it. After success, show the order number, the total, and what happens next.

**Sign-in:** two clear choices, "Sign in" and "Create account". Show the two-factor code field when the server asks for a code. After creating an account, explain that they must open the email first.

## 6. Phone first

- Design at 360px first. Decide what matters most there, then keep the same order of importance on big screens. Extra space is not a reason to add things.
- Think "one eye and one thumb": the person is distracted and holds the phone in one hand.
- **Content before menus.** The phone header has only the logo, the cart and a menu button. Repeat the links at the bottom of each page, so no page is a dead end.
- Put main actions in the middle or lower part of the screen. When the cart has items, a slim bar at the bottom may show the count, total and "See your order". It must respect the phone's safe area and never cover content or the keyboard.
- Touch targets are at least 44 by 44px, with at least 8px between them. Keep delete and cancel away from the main button.
- Nothing may depend on hover. Every swipe also has a visible button.
- Do not add your own "Back" button in the header; the browser has one. The browser's back button must always work.
- On cart, checkout and sign-in, hide links that lead away from finishing.
- **Forms:** one column, short, with a visible label above each field. Placeholder text is only for examples. Use the right field type and settings: `type="email"`, `type="tel"`, `inputmode`, `autocomplete` (`name`, `tel`, `street-address`, `current-password`, `new-password`, `one-time-code`), and turn off capital letters and autocorrect for email. Use good starting values. Use buttons, not a dropdown, for two to five choices.

## 7. Look

### Direction

- **My brand colors come first.** If I gave none, propose a palette that fits the business. Take the mood, light and materials from my photos and let them guide fonts, shapes and spacing.
- Give the design one personality and keep it everywhere: fonts, color, corner shape and the tone of the words must agree.
- Choose **one** bold idea people will remember, taken from the business itself (its product, tools, place or craft). Keep everything around it quiet.

### Four checks for every screen

1. **Closeness:** related things sit together, unrelated things sit apart. The space around a group is always larger than the space inside it. A heading is closer to its own text than to the text above.
2. **Alignment:** everything lines up with something else. Use one strong left edge. Do not center text longer than two lines, and do not mix centered and left-aligned text in one section.
3. **Repetition:** the same thing looks the same everywhere. Turn one detail (a shape, line or type style) into the mark of the brand.
4. **Contrast:** if two things are different, make them clearly different. Almost the same looks like a mistake.

### Importance

- Every screen has one most important thing. Squint at the screenshot: if you cannot find it, make the other things quieter instead of making it louder.
- Show importance with weight and color before size. Use three text colors (main, secondary, quiet) and two weights (400-500 and 600-700).
- One solid main button per screen, outlined or soft second buttons, and link-style third actions. Delete is not big and red until the confirmation step.
- Do not label the obvious: "$4.50", not "Price: $4.50"; "3 items", not "Items: 3". Form fields always keep their labels.
- Section titles in staff screens can be small; the data matters more.

### Fixed scales

Define these first and use no other values.

- **Spacing and sizes (px):** 4, 8, 12, 16, 24, 32, 48, 64, 96, 128. Start with too much space, then remove some.
- **Text (px, written in `rem`):** 14, 16, 18, 20, 24, 30, 36, 48, 60. Body text is at least 16. Use 14 only for short secondary text. Large headings shrink more on phones than body text does.
- **Line height:** about 1.5 to 1.6 for body text, 1 to 1.2 for large headings. Lines of 45 to 75 letters.
- **Colors:** 8 to 10 greys with a slight warm or cool tint, 5 to 9 shades of the brand color, and a few shades for success, warning and error. Each has a light and a dark mode value. No plain black. On a colored background, use a shade of that color for quiet text, not grey.
- **Corners and shadows:** one corner style, and three shadow levels that mean height (button, menu, dialog). Light comes from above.
- **Widths:** give each part the width it needs. A form can stay at 480px on a big screen.

### Fonts

- One family, or two that are clearly different. Never two that are similar.
- Choose families with several weights that support all my languages. The license must allow websites; keep the license file next to the fonts.
- Use few font files, in WOFF2, with `font-display: swap`.
- The logo is the business name in a good font, unless I supply one.
- Use `text-wrap: balance` for headings, right-aligned numbers in tables, and button labels on one line.

### Pictures

- Use my real photos. Never use fake photos of the product, place or team. If I have none, make a design that works with type and color, and list the photos I should take.
- Put item pictures in one fixed shape with `object-fit: cover`, and a thin, soft inner edge so light pictures do not melt into the page.
- Text on a photo needs an overlay that keeps it readable everywhere.
- Do not blow up small icons.

### Do not make it look AI-generated

Avoid these unless my brief asks for them:

- purple or blue gradients, gradient text, glows, glass effects, "AI-powered" badges
- cream background with a thin serif and a terracotta accent, or black with one neon color
- a row of three identical rounded cards with an icon, a title and a sentence
- a small capital-letter label above every heading, or 01 / 02 / 03 when it is not a real sequence
- one word of the headline in another color or in italics
- emoji as icons, and the same shadow and corners on everything
- every section fading in from below

Separate things with space or a slight background change before you use a line or a box.

## 8. Words that sell

Write for the **one customer** in my brief, as if you were talking to them. Write the real text before you design the section.

- **Headline:** say plainly what is sold, for whom or where. It must make sense in two seconds, like a road sign. Clear beats clever: no puns or slogans that could fit any business.
- **Below it:** one sentence with the main benefit, or the hassle it removes.
- **Benefits, not only features.** Ask "so what?" until the answer matters to the customer. "Baked at 5 am" becomes "Still warm when you open the door". Only use it if it is true.
- **Be exact.** Numbers, names, places and times convince; "high quality" and "excellent service" do not. Write numbers as digits.
- **Answer the doubts** from my brief next to the place where they appear: payment beside the button, delivery beside the address.
- **Proof** is real and named, or it is left out.
- **Buttons say what happens:** "See the menu", "Add to order", "Place order". Not "Submit", "Get started" or "Learn more". An action keeps the same name all the way: "Place order", then "Order placed".
- **Captions** under important photos get read more than body text. Use them to say something useful.
- Every page has a clear heading and one next step, because visitors can arrive on any page.
- Short sentences (about 12 words), paragraphs of four sentences at most, simple words, active voice. More "you" than "we". Then cut at least 20%.
- Banned words: amazing, best, world-class, innovative, cutting-edge, seamless, elevate, unlock, solutions, passionate.
- No false hurry. Say "now", "today only" or "3 left" only when it is true.
- Errors say what happened and how to fix it, without blame. Empty pages say what to do next: "No orders yet. See the menu."
- If the website is in more than one language, write each language naturally instead of translating word by word.

## 9. Movement

Choose the **3 to 5** effects that suit the business best. Use one effect per element, and the same effect for the same kind of element.

1. **Arrow relay:** the arrow leaves one side and a new one enters from the other. Links with arrows.
2. **Letter roll:** letters roll up to show a copy. Menu links.
3. **Square fill:** a small square grows to fill the button. Second buttons.
4. **Tracing line:** a line draws around the border. One featured card.
5. **Lift and tilt:** a card rises and tilts slightly toward the pointer. Item cards.
6. **Brackets:** corner brackets close around the target. Gallery pictures.
7. **To Sent:** "Send" becomes "Sent" with a check, only after the server says it worked. Forms.
8. **Selection hop:** the marker moves to the new choice. Tabs and toggles.
9. **Plus to cross:** the plus turns into a close icon. Questions and menus.
10. **Pen underline:** a hand-drawn line draws under one key phrase.
11. **Cursor ring:** a ring follows the pointer. Keep the normal cursor; computers only.

- Prefer movement that answers an action (added, opened, sent) over movement that plays by itself. At most one automatic moment on the home page.
- Usually 150 to 300 ms. Animate `transform` and `opacity`. Nothing may delay reading or tapping.
- Every effect except the cursor ring also works with keyboard and touch, and has a still version for reduced motion.
- Checkout, account, staff and admin screens stay almost still.

## 10. Staff and admin screens

These are tools, not advertising. Use the same colors and fonts, but tighter spacing.

- Orders come first: newest on top, with number, customer, phone (tap to call), address, items, total, payment and status. Status is a word plus a color, never color alone.
- On a phone, show each order as a short card. On a computer, use a table.
- The template has no screen yet for **contact messages** and for **item pictures**, although the server supports both. Build them.
- Ask before cancelling, deleting, marking as paid or changing a role, as the project does now.
- When someone else changed an item first, the server answers "Item was changed or deleted". Show that and load the list again.

## 11. Quality

- **Sizes:** check 360, 768, 1024 and 1440px, and text at 200%. Nothing scrolls sideways. Use `svh`, not `vh`, for full-height parts.
- **Accessibility:** WCAG 2.2 AA. Contrast at least 4.5:1 for text, and 3:1 for large text and control edges. Real headings, labels and buttons, alt text, a skip link, a visible focus outline, full keyboard use. When the page changes, move focus to the new heading and change the title. Dialogs keep focus inside and give it back.
- **States:** every list and form has loading, empty, error (with "Try again") and success. Loading placeholders have the size of the real content.
- **Speed:** largest content visible in under 2.5 seconds on a normal phone connection, no jumping layout. The server sends files uncompressed, so keep JavaScript small (it is about 73 KB compressed today), load staff screens only when needed, and remind me to turn on compression at the host. Give pictures a width and height, and load those further down the page later.
- **Search and sharing:** title and description per page, favicon, sharing picture, `robots.txt`, sitemap. Apps that preview links read only `index.html`, so put good general information there. This kind of website is weaker on Google than one built on the server, and unknown addresses answer 200 instead of 404. Tell me if my brief depends on being found on Google.
- **Arabic or Hebrew:** set `lang` and `dir="rtl"`, use CSS logical properties such as `margin-inline`, turn arrows around, and keep phone numbers and prices readable. The server's emails exist only in English and Arabic.
- **Code:** no `any`. One job per component. Do not add `useMemo` or `useCallback` without a measured need. No unused code or packages.
- **Tests:** the 13 existing web tests protect real behavior. Keep every check. When a screen moved, change only the steps that reach it, and list those changes for me. Add tests for the cart, checkout, contact form and new pages, finding elements by role and label. The test browser has no `matchMedia` or `IntersectionObserver`, so the code must work without them.

## 12. Final check

Run these from the project folder and fix what fails:

    npm run build
    npm run lint
    npm run format:check
    npm test -w web

Then, on the built site (`npm start`) in a real browser, with a test database and never real customer data:

- [ ] A visitor looks at items and fills a cart, creates an account, confirms the email, and the cart is still there
- [ ] An order with two items is placed; pressing the button twice makes only one order
- [ ] Cancel an order, send a contact message, reset a password, sign in with two-factor login
- [ ] Staff mark an order as paid, upload a picture and read a message
- [ ] The connection is cut during checkout: a clear message appears and nothing typed is lost
- [ ] No errors in the browser console
- [ ] The first screen says what is sold and has one main button
- [ ] Every fact is real; list every `[PLACEHOLDER]` that is left
- [ ] Keyboard only, reduced motion, light and dark mode, all four sizes
- [ ] The four checks in section 7 and the "AI-generated" list, on every page

Report what passed, what failed, what you could not test and what you assumed. Never claim a check you did not run.
