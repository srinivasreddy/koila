# X Book Image to Amazon (Chrome Extension)

Scans visible tweet images on x.com for books using Claude's vision AI. When a book is detected, click the result to open an Amazon search on your country's Amazon site.

## How it works

1. Click the extension icon on any x.com page.
2. The popup fetches up to 5 tweet images currently visible in the feed.
3. Each image is sent to Claude Haiku (vision) which identifies whether a book is present and reads the title/author from the cover.
4. Your country is detected via IP geolocation (ipapi.co) and mapped to the correct Amazon domain.
5. If a book is found, click **Search on amazon.xx** to open an Amazon search pre-filled with the title and author.

## Setup

### 1. Get an Anthropic API key

Sign in at [console.anthropic.com](https://console.anthropic.com) and create an API key.

### 2. Load the extension

1. Open Chrome and go to `chrome://extensions/`.
2. Enable **Developer mode** (top-right toggle).
3. Click **Load unpacked** and select this folder.

### 3. Add your API key

1. Click the extension icon → **Open Options** (or right-click → Extension options).
2. Paste your `sk-ant-…` key and click **Save**.

## Files

| File | Purpose |
|------|---------|
| `manifest.json` | Extension manifest (MV3) |
| `content.js` | Extracts tweet image URLs from the x.com page |
| `popup.html/js` | UI — loading state, book result, Amazon button |
| `options.html/js` | API key configuration |

## Country mapping

Country is detected via IP (ipapi.co) and falls back to `navigator.language`. Supported domains include amazon.com, .co.uk, .de, .fr, .co.jp, .in, .com.au, .ca, and more. Unmapped countries default to `amazon.com`.

## Notes

- The API key is stored in `chrome.storage.sync` — it stays in your browser and is only ever sent to Anthropic's API endpoint.
- Each icon click costs one or more Claude Haiku vision API calls (one per image until a book is found). Haiku is the cheapest Claude model.
- If the page has no tweet images, the popup lets you open the Amazon homepage for your region.
- If the extension icon is clicked on a non-x.com page, the popup will prompt you to go to x.com first.
