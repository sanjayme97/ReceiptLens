# ReceiptLens: Receipt Parser

Upload a receipt photo, let the AI read it, fix anything it got wrong, and save it.

## Running locally

You need Node 18+ and an Anthropic API key.

```bash
cp .env.example .env
# open .env and set ANTHROPIC_API_KEY=...

npm run install:all   # install dependencies
npm run dev           # start the app
```

Open http://localhost:5173.

Both the frontend and backend run together - there's only one URL to open.

### Settings (see `.env.example`)

| Variable            | What it does                                     |
| ------------------- | ------------------------------------------------ |
| `ANTHROPIC_API_KEY` | Required. Your Anthropic key for the AI parsing  |
| `LLM_MODEL`         | Optional. Defaults to `claude-sonnet-4-6`        |
| `LLM_PROVIDER`      | Optional. Only `anthropic` works right now       |
| `PORT`              | Optional. Backend port, defaults to `4000`       |

## Stack

| Layer      | Choice                                       |
| ---------- | -------------------------------------------- |
| Frontend   | React + Vite + TypeScript                    |
| Backend    | Node + Express + TypeScript                  |
| Validation | Zod                                          |
| Storage    | JSON file (`server/data/receipts.json`)      |
| LLM        | Claude `claude-sonnet-4-6` via Anthropic SDK |

## Project layout

```
.
├── package.json            # root, runs both with `concurrently`
├── .env.example
├── server/                 # backend
│   └── src/
│       ├── index.ts        # routes
│       ├── llm.ts          # AI call + response validation
│       ├── schema.ts       # data shapes
│       └── storage.ts      # read/write receipts
└── client/                 # frontend
    └── src/
        ├── App.tsx
        ├── api.ts
        ├── pages/{HomePage,UploadPage,ReviewPage}.tsx
        └── styles.css
```

## API

```
POST   /api/receipts/parse    upload image, returns parsed receipt data
GET    /api/receipts          list all saved receipts
GET    /api/receipts/:id      get one receipt
POST   /api/receipts          save a new receipt
PUT    /api/receipts/:id      update a receipt
DELETE /api/receipts/:id      delete a receipt
```

---

## What I built

Upload a JPG or PNG receipt, and the app sends it to Claude which reads it and fills in the fields for you. You land on a review screen showing the receipt photo alongside the filled-in fields - merchant, date, line items (add / edit / delete), and totals. If the numbers don't add up, a warning shows before you save. The home page shows all saved receipts, and you can click any one to edit it again.

## Biggest tradeoffs

### 1. "Needs review" flags instead of confidence scores

Rather than asking the AI to give a confidence percentage, I ask it to mark fields it isn't sure about with a simple flag. A percentage looks precise but doesn't mean much coming from an AI - it doesn't tell you what to do. A flag does: it shows a yellow highlight on that field so you know exactly where to look.

This also handles bad images cleanly. A blurry photo, a faded receipt, or a photo that isn't a receipt at all - in every case, the AI flags the fields it couldn't read, and the user sees a banner telling them what to check before saving.

### 2. The correction screen is the main thing, so I focused there

The review screen shows the receipt image next to editable fields. Line items are a table where you can edit each row directly, add new rows, or delete them. There's a running total at the bottom so you can see if the numbers match. Fields the AI wasn't sure about are highlighted in yellow so you know exactly what to look at first. If the numbers don't add up, a warning banner appears at the top before you save. Errors show up right on the page rather than disappearing.

### 3. Four fixed adjustment fields, kept simple on purpose

Every bill has some amounts added (tax, tip, service charge) and some subtracted (discounts, coupons). A flexible version would let each bill show as many addition and subtraction rows as needed, labeled freely. For now I used four fixed fields - subtotal, tax, discount, tip - which covers most cases and keeps the screen simple.

### 4. Claude Sonnet, called directly via the Anthropic SDK

I chose Claude, but Gemini would have been a fair alternative - it is also a capable vision model. The reason I went with Claude is that I already had an Anthropic key. Within the Claude family, Sonnet 4.6 is the right pick - cheaper models sometimes fail to both read messy receipt text and follow the output rules at the same time, and the most powerful model costs about 5x more for no real gain on this task.

I called the SDK directly rather than using a framework like LangChain or LangGraph. Those frameworks are useful when you need to switch between many LLMs or chain multiple steps together, but for a single focused call the native SDK is more direct and reliable. I had also used the Anthropic SDK before, so it was the natural choice.

## Where I used the AI

- **While building:** I started with my own ideas about how the app should work, then brainstormed with Claude to sharpen them - things like how to handle bad output, what the data shape should look like, and how correction should feel. For the actual coding I used Claude Code, which wrote most of the implementation. I reviewed everything it produced, pushed back where needed, and kept ownership of the decisions.
- **What I decided myself:** what counts as a line item, how the review flags work, what happens when numbers don't match, how failures are shown to the user, and when to stop building.

## What I'd do with another week

1. **Click a field, see where it came from on the receipt.** Right now the receipt image is shown alongside the form and you can zoom in to check it, but you still have to scan the whole image yourself to find the value. What I'd want instead is: when you click on a field - say the total or a line item - the matching part of the receipt image highlights automatically, so you can verify it in one glance without searching. To do this properly, especially for individual line items, the AI would need to return bounding box coordinates - the pixel region on the image where it read each value from. Claude did not give me reliable pixel-level coordinates in the simple flow I built, so I would likely add a dedicated OCR/layout step for this.
2. **Smarter retry.** Right now it retries with the same model and a stricter message. Better options: use a stronger model on the retry so you only pay more when needed, or use a feature from Anthropic that forces the AI to always return correctly formatted output - which would mostly remove this problem entirely.
3. **Better support for Indian receipts.** Indian bills often have local tax breakdowns, regional language text, and different number formats. The app doesn't handle these well right now and would need changes on both the AI side and the correction screen to support them properly.
4. **A small test set of real receipts.** Without a set of known good receipts to test against, there is no way to know if a change actually improves accuracy or breaks something else. Even 15–20 receipts with correct answers would make it much easier to measure how well the app is doing.
5. **Automated tests for the important parts.** These have been manually tested, but automated tests would mean you don't have to re-check by hand every time something changes. The three most useful ones: bad AI output gets rejected, the mismatch warning logic is correct, and the save and load round-trip works.


## Pushback on the spec

> *"A results view that shows the extracted fields … the user can edit any field inline and save the corrected version."*

The spec frames correction as a typing problem - show the fields, let the user fix them. I'd push back on that. Typing the fix takes two seconds. The hard part is *noticing* something is wrong in the first place, especially on a long receipt where the AI read `7.99` instead of `1.99`. Showing the photo next to the form helps, but the user still has to scan the whole image themselves.

The deeper issue is that the spec only considers a photo upload, but receipts today come in many forms - PDFs, email attachments, food delivery app links, WhatsApp forwards. Treating the input as always a camera image limits who this is actually useful for. I built what the spec asked, but I'd want to revisit that assumption before calling it a real product.