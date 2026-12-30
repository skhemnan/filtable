# Filtable

Point Filtable at any JSON API, pick the fields you want, and get a clean spreadsheet.

It handles the parts that make API data painful in a spreadsheet: auth, CORS, pagination, nested objects, fields that only appear in some rows, and CSV quoting that Excel actually reads.

## What it does

1. **Get the data.** Paste an API URL, paste JSON, or upload a `.json` file.
2. **Authenticate.** Bearer token, API key in a header, API key in the URL, or Basic auth. Keys are used for the request and never saved.
3. **Follow pages.** Filtable follows `Link` headers (GitHub style), next URLs and cursors in the body, Stripe-style `has_more`, or a page-number parameter, up to 20 pages.
4. **Choose the rows.** If the response has several lists, pick which one becomes the rows.
5. **Pick columns.** Tick fields by hand, rename them, or describe what you want ("order id, customer email and total") and Claude picks and names them. Claude sees only field names, never your data.
6. **Export.** Download CSV or Excel, or copy straight into Google Sheets.
7. **Reuse.** Save the setup as a recipe and re-run it in one click, or share it as a link. Recipes and links never contain keys.

When a call fails, Filtable explains it like a support engineer would: what happened, why, and what to try. A 401 names the auth scheme the API asked for, a 429 says how long to wait, and a rate-limit 403 is told apart from a permissions 403.

## How it works

```mermaid
flowchart LR
  UI[React app] -- "POST /api/fetch<br/>url + auth headers" --> Proxy[Netlify Function<br/>server/proxy.js]
  Proxy -- "GET with auth" --> API[(Any public API)]
  UI -- "POST /api/pick-fields<br/>field names + request" --> Picker[Netlify Function<br/>server/pickFields.js]
  Picker -- "structured output" --> Claude[Claude API]
  UI --> Export[CSV / Excel / Sheets]
```

- **`server/proxy.js`** makes the API call server-side, so browser CORS rules don't block it. It resolves the host name and refuses loopback, private, link-local (including cloud metadata at 169.254.169.254), carrier-NAT and reserved addresses, including IPv4 addresses hidden inside IPv6. It re-checks every redirect, drops credentials when a redirect leaves the original site, times out after 15 seconds, caps responses at 5 MB, and passes back only the response headers the app needs (content type, pagination and rate-limit headers). Nothing is logged.
- **`server/pickFields.js`** sends the field names and the user's description to Claude (`claude-opus-5-6`, low effort, structured output with server-side fallbacks), then keeps only fields that really exist. A small per-instance rate limit slows abuse; set a spend limit on the API key as the real cap.
- **`src/lib/`** holds the pure logic, each with tests: flattening and CSV (`csv.js`), the `.xlsx` writer (`xlsx.js`), auth (`request.js`), finding lists in a response (`records.js`), pagination (`pagination.js`), recipes and share links (`recipes.js`) and error explanations (`explain.js`).
- If the app is hosted without its functions, it falls back to calling the API straight from the browser, and explains CORS when that fails.

### Security notes

- Keys live in page memory only. Recipes, share links and local storage never hold them, and saved URLs drop query parameters that look like secrets (`api_key`, `token`, `access_token` and similar).
- Share links put the recipe in the URL fragment (`#recipe=...`), which browsers don't send to servers.
- Cells starting with `=`, `+`, `-` or `@` get a leading apostrophe in CSV and Sheets output so spreadsheets don't run them as formulas. The Excel export writes text as inline strings, which Excel never runs.
- The proxy checks addresses before connecting, which leaves a small DNS-rebinding window between the check and the connection. Netlify's network is the backstop; a self-hosted copy should also run behind an egress firewall.

## Run it

```bash
npm install
npm run dev     # app and both API functions on http://localhost:5173
npm test        # unit and flow tests
npm run build   # production build in dist/
```

`npm run dev` serves `/api/fetch` and `/api/pick-fields` through Vite, so the Netlify CLI isn't needed locally.

AI field picking is off until credentials are set. Locally:

```bash
ant auth login   # or set ANTHROPIC_API_KEY, ant CLI: https://platform.claude.com/docs/en/cli-sdks-libraries/cli/quickstart
```

Note: `claude-opus-5-6` needs 30-day data retention on the Anthropic account. Under zero data retention, change `MODEL` in `server/pickFields.js` to `claude-opus-5-5`.

## Deploy to Netlify

1. In Netlify, choose **Add new site > Import an existing project** and pick this repository. `netlify.toml` sets the build command, the `dist` folder and the functions folder.
2. To turn on AI field picking, add an `ANTHROPIC_API_KEY` environment variable under **Site configuration > Environment variables**, then redeploy. Without it, everything else works and the picker says it isn't set up.

## Try it

- **GitHub (auth plus Link-header pagination):** `https://api.github.com/user/repos?per_page=30` with a personal access token as a bearer token. Raise **Most pages** to pull every repo.
- **Stripe test mode (nested data plus has_more):** `https://api.stripe.com/v1/charges?limit=20` with a test secret key as the Basic username, then ask for "charge id, customer email, amount and status".
- **A wrong key on purpose:** see the 401 explanation.
- **No key at all:** `https://jsonplaceholder.typicode.com/users` and pick `address.city` and `company.name`.

## History

Filtable started in 2020 as a weekend React project: paste a public URL, tick fields, download a CSV. It only worked on APIs with no auth and open CORS, read columns from the first row only, and wrote CSV that Excel misread. Version 2.0 rebuilt it in six steps:

1. Vite and React 19, correct CSV (RFC 4180 quoting, Blob download, all-row columns)
2. Server-side fetch with auth and private-address blocking
3. Row source picker, pagination, paste and upload
4. Excel and Sheets export, saved recipes and share links
5. Plain-English field picking with Claude
6. Plain-language error explanations

Thanks to [hughsk/flat](https://github.com/hughsk/flat) for JSON flattening and [fflate](https://github.com/101arrowz/fflate) for zipping the Excel file.
