# Operations Guide

## Optional CopperKnob integration

Request a personal API key from CopperKnob and place it in `server/data/copperknob-api-key`,
or set `COPPERKNOB_API_KEY_FILE` to the path of a protected key file (relative paths are resolved
from `server/`). Never commit the key or expose it to the browser. The default directory is
gitignored. Restrict file access to the account running the server (for example,
`chmod 600 server/data/copperknob-api-key` on Unix).

Without a key, or when CopperKnob rejects it, search and CopperKnob stepsheet checks are disabled;
the rest of the app works normally. The first status check uses one API request to validate a new
key. Temporary service failures and rate limits are reported separately from invalid links.

The app stores CopperKnob metadata and a source link, not stepsheet instructions. It derives and
stores a reference from recognized stepsheet links, including existing links during migration;
the extracted reference has not necessarily been verified by the API. On save, a recognized
CopperKnob stepsheet link determines the reference. If that link is removed or points elsewhere,
the reference falls back to the original CopperKnob source when one exists. The original source
link is retained as attribution.

CopperKnob permits 60 requests per minute. Searches and link checks share a rolling limit stored
in the choreography database, so server processes using the same key must share that database.
Do not use the same key from separate databases or other applications unless their combined usage
is limited externally. This limiter cannot coordinate independent deployments.

## Local Production Server (PM2)

Run the app as a persistent local service that auto-starts on login and rebuilds after every commit.
Commands below assume the repository root as the starting directory.

### Setup

```bash
# 1. Build the server and client
cd server && npm run build && npm run build:pm2 && cd ..
cd client && npm run build && cd ..

# 2. Create local PM2 config
cp .env.pm2.example .env.pm2
# Edit .env.pm2 and set NODE_BINARY to: $(which node)

# 3. Start with PM2
pm2 start server/dist/pm2/ecosystem.config.cjs

# 4. Register as a login item (run once)
pm2 startup launchd   # copy and run the printed sudo command
pm2 save
```

App is available at **`http://localhost:3001`**.

If `line-dance` was registered before the backend build was introduced, its PM2 entry point
still points to TypeScript. After building, recreate that process and save the updated PM2
configuration:

```bash
pm2 delete line-dance
pm2 start server/dist/pm2/ecosystem.config.cjs
pm2 save
```

### Useful Commands

```bash
pm2 status
pm2 logs line-dance
pm2 restart line-dance
pm2 reload line-dance      # zero-downtime reload
```

### Auto-Deploy On Commit And Pull

The PM2 configuration is compiled from `ecosystem.config.cts` by `npm run build:pm2`.
It reads `.env.pm2` from the repository root and runs the compiled server from that root.
The `post-commit` hook rebuilds the server, PM2 configuration, and client and restarts PM2 after a commit.
The `post-merge` hook runs the same deployment once after a successful merge or fast-forward pull.
Squash merges are deployed after the resulting commit instead.
To avoid deploying intermediate commits during a pull, configure this repository to use merges:

```bash
git config --local pull.rebase false
```

An explicit rebase can still trigger deployment for each replayed commit.
The hooks resolve PM2 from `PATH` or an existing nvm installation; set `PM2_BINARY` to an absolute executable path to override this lookup.
Build or restart failures stop deployment without reporting success. An existing process with a
different entry point must be recreated as described above. The commit itself is already created
when this hook runs.

### Uninstall

```bash
pm2 stop line-dance && pm2 delete line-dance && pm2 save
pm2 unstartup launchd   # copy and run the printed sudo command
```

## Migrations

Choreography and dance-group schema changes are versioned under `server/migrations/`. The server runs migrations on startup; run them manually from the repository root with:

```bash
cd server && npm run build && npm run migrate
```

- Migration `013_add_session_choreography_repetitions` adds status and origin tracking. Existing assignments are classified by their first occurrence per course but are not retroactively linked or automatically expanded.
- Corrective migration `014_backfill_planned_session_repetitions` fills missing repetitions from legacy new-dance assignments in their next two course slots when those target dates are today or later in Europe/Berlin. Existing assignments and past session contents stay intact. Eligible legacy sources are enabled for subsequent automatic redistribution; already-managed sources are left unchanged so manually removed repetitions are not restored.
- Migration `015_remove_sessions_without_course` removes legacy sessions whose course no longer exists, along with their assignments.
- Choreography migration `016_create_choreography_songs` moves the `song` and `artist` columns of every choreography into the new `choreography_songs` table (one song each; an artist without a title becomes the title) and then drops both columns. This cannot be undone, so back up the choreography database before deploying. Dance-group migration `016_add_session_choreography_song` adds the nullable `session_choreographies.song_id`.
- Choreography migration `017_add_song_music_metadata` creates the `genres` table and adds the nullable `bpm`, `length_seconds` and `genre_id` columns to `choreography_songs`. It only adds structures; existing songs keep all data.
- Choreography migration `025_add_song_ai_music_flag` adds `choreography_songs.is_ai_music` (default 0). The former hashtag "AI Musik" is moved to that flag for every choreography with exactly one song (flag set, hashtag link removed; the hashtag itself is deleted once no choreography uses it). Choreographies with the hashtag but no or several songs keep it, because the song is ambiguous; assign the flag to them manually. Back up the databases before deploying.
- Choreography migration `026_add_copperknob_integration` adds the source and reference fields and
  the shared API request limiter. It derives references from recognized existing CopperKnob
  stepsheet URLs without contacting the API. Back up the database before deploying.
