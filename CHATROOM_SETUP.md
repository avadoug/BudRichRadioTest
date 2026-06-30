# The Green Room Chatroom Setup

## What Was Added

- `chat.html`: dedicated live chatroom page using the UI name "The Green Room".
- `assets/js/chat.js`: chat behavior, join flow, channel switching, message rendering, Supabase Realtime integration, local demo fallback, reports, reactions, presence, moderation guards, and IRC-style commands.
- `assets/css/styles.css`: chatroom layout and responsive styling.
- `supabase-chat-schema.sql`: Supabase tables, indexes, RLS policies, and Realtime setup notes.
- `sitemap.xml`: adds the chat page.

The main navigation and footer now link to `chat.html`.

## How The Chatroom Works

The page is static HTML/CSS/JS. On load, `assets/js/chat.js` checks `window.BUD_RICH_CHAT_CONFIG`.

If Supabase credentials are present:

- Messages are loaded from `chat_messages`.
- New messages are inserted into `chat_messages`.
- Supabase Realtime listens for `INSERT` updates in the active room.
- Reactions are stored in `chat_reactions`.
- Reports are stored in `chat_reports`.
- Recently active users are tracked in `chat_presence`.

If Supabase credentials are missing:

- The page runs in local demo mode using `localStorage`.
- Messages persist after refresh in the same browser.
- BroadcastChannel/storage events make it work across tabs on the same browser.
- This mode is for testing only and is not a production backend.

## Supabase Setup

1. Create a Supabase project.
2. Open the SQL editor.
3. Run `supabase-chat-schema.sql`.
4. Enable Realtime for:
   - `public.chat_messages`
   - `public.chat_reactions`
   - `public.chat_presence`
5. Add the public project URL and public anon or publishable key to the config in `chat.html`.

Supabase Realtime docs:

- https://supabase.com/docs/guides/realtime/postgres-changes
- https://supabase.com/docs/guides/realtime/subscribing-to-database-changes

## Frontend Config

In `chat.html`, replace the empty config:

```html
<script>
  window.BUD_RICH_CHAT_CONFIG = window.BUD_RICH_CHAT_CONFIG || {
    supabaseUrl: "",
    supabaseAnonKey: ""
  };
</script>
```

With:

```html
<script>
  window.BUD_RICH_CHAT_CONFIG = {
    supabaseUrl: "https://YOUR_PROJECT.supabase.co",
    supabaseAnonKey: "YOUR_PUBLIC_ANON_OR_PUBLISHABLE_KEY"
  };
</script>
```

Only use a public anon or publishable key. Never place a Supabase service role key in frontend code.

## Tables

`chat_messages`

- Stores message text, display name, role, status, room, client id, timestamp, soft-delete flag, and moderation status.
- Initial load fetches the most recent 75 messages.
- Scrolling to the top loads older history in batches of 50.

`chat_reactions`

- Stores simple message reactions keyed by message, client id, and emoji.

`chat_reports`

- Stores user reports for future moderation review.

`chat_presence`

- Stores recently active display name, role, status, room, session id, and `last_seen`.

## Channels

Current channels are defined in `assets/js/chat.js`:

- `general`
- `grow-help`
- `strains`
- `breeding`
- `products`
- `industry`
- `events`
- `off-topic`

To add a channel:

1. Add it to the `CHANNELS` array in `assets/js/chat.js`.
2. Add the room id to the SQL `room` check constraints in `supabase-chat-schema.sql`.
3. Re-run the relevant constraint migration in Supabase.

## Moderation And Safety

Included now:

- Empty messages blocked.
- Message length capped at 600 characters.
- Display names capped at 28 characters.
- HTML is rendered with `textContent`, not injected as HTML.
- Basic sales/sourcing/spam/medical-guarantee guard.
- Send cooldown between messages.
- Report button on each message.
- Soft-delete/moderation fields in the database schema.
- Community rules visible in the room.

Future admin upgrades:

- Add authentication.
- Create an admin-only moderation dashboard.
- Add policies for admin updates to `is_deleted` and `moderation_status`.
- Add mute/ban tables keyed by user id, client id, or IP-aware server logic.
- Add pinned notices stored in a table instead of hardcoded copy.

## IRC-Style Commands

- `/help`: shows local command help.
- `/topic`: shows the current channel topic.
- `/me action`: posts an action-style message.
- `/clear`: clears the local view only. History reloads on refresh or channel switch.

## Local Testing

From the project folder:

```bash
python -m http.server 4173
```

Open:

```text
http://localhost:4173/chat.html
```

Without Supabase config, local demo mode should allow:

- Joining with a display name.
- Sending messages.
- Refreshing and seeing messages persist locally.
- Opening another tab and seeing new local messages appear.

With Supabase config, test in two browsers or devices to confirm realtime messages.

## Vercel Deployment

This is still a static site. No build command is required.

Safe deployment rules:

- Put only the Supabase public anon or publishable key in the frontend config.
- Do not expose `service_role` or secret keys.
- Run `supabase-chat-schema.sql` in Supabase before sending real traffic to the page.
- Enable Realtime publication for `chat_messages`, `chat_reactions`, and `chat_presence`.
- Keep RLS enabled.

If the site is later migrated to Vite/Next.js, move the public values into environment variables such as:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`

or:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`

## Optional Upgrades

- True Supabase Presence channels instead of the `chat_presence` table.
- Broadcast-based Realtime for larger scale.
- Authenticated profiles.
- Admin moderation dashboard.
- Persistent pinned notices.
- Threaded replies.
- Image uploads with strict moderation.
- Per-channel unread counts across sessions.
