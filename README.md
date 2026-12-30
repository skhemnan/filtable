# Filtable

Paste an API URL, pick the fields you want, and download them as a CSV.

Filtable flattens nested JSON (so `user.address.city` and `items[0].sku` become columns), lets you tick the fields you need, and writes a spreadsheet-safe CSV.

## Filtable 2.0

Filtable started as a 2020 weekend project. Version 2.0 rebuilds it as a working API-to-spreadsheet tool. Planned milestones:

1. **Modern base and correct CSV** (this branch)
2. Server-side fetch with API keys and bearer tokens, so APIs that block browsers (CORS) or need auth work
3. Choose which array to export, pagination, paste JSON or upload a file
4. Excel and Google Sheets export, saved recipes
5. Pick fields in plain English with Claude
6. Plain-language explanations for API errors (401, 403, 404, 429, CORS)

### What changed in milestone 1

- Moved from Create React App (React 16) to Vite and React 19.
- CSV quoting follows RFC 4180: quotes are doubled instead of backslash-escaped, so Excel and Sheets read cells with quotes correctly.
- The download uses a Blob instead of a data URL, so a `#` in the data no longer cuts the file short. A UTF-8 byte-order mark keeps accents and emoji intact in Excel.
- Columns come from every record, not just the first, so fields that only appear in later rows are kept.
- Array paths with two or more digits are named correctly (`items[12].name`, not `items[1]2.name`).
- Missing values are empty cells instead of the text "Not Found".
- Cells that start with `=`, `+`, `-` or `@` get a leading apostrophe so spreadsheets don't run them as formulas (plain numbers like `-5` are left alone).
- A single JSON object exports as one row instead of nothing.
- Clear error messages when the URL can't be reached, returns an error status or isn't JSON.
- Select all and Clear buttons, and a row and field count.
- Unit tests for the CSV logic (`src/lib/csv.test.js`).

## Run it

```bash
npm install
npm run dev     # local dev server
npm test        # unit tests
npm run build   # production build in dist/
```

Until milestone 2, the browser calls the API directly, so it only works with public APIs that allow cross-site requests and need no key.

Thanks to [hughsk/flat](https://github.com/hughsk/flat) for JSON flattening.
