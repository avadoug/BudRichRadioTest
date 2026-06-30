# Bud Rich Radio Static Site

This is a static HTML/CSS/JS rebuild of the Bud Rich Radio website from the provided source content.

## Run Locally

Open `index.html` directly in a browser, or serve the folder with a simple local server:

```bash
python -m http.server 4173
```

Then visit `http://localhost:4173`.

## Deploy

- GitHub Pages: publish this folder from the repository root.
- Vercel: import the repository as a static project. No build command is required. `vercel.json` enables clean extensionless URLs.

## Content Notes

See `CONTENT_STRUCTURE.md` for the content map, page organization, missing content, and future recommendations.

## Chatroom

The Green Room live chat is available at `chat.html`. It works in local demo mode until Supabase is configured. See `CHATROOM_SETUP.md` and `supabase-chat-schema.sql` for production setup.
