# Aetheris — Autonomous AI Marketing Agency (university project)

A front-end web app that simulates an AI marketing agency. The boss manages 8 AI agents, a 1,000-lead sales pipeline, clients, tasks and client chat. Clients see only their own portal.

> **Demo project.** Items marked **DEMO DATA** are sample data. The app never sends emails and never takes payments.

## Submission links

| Item | Link | Status |
|---|---|---|
| Live site (new version) | [aetheris-ai-marketing-agency.onrender.com](https://aetheris-ai-marketing-agency.onrender.com) | Live |
| Boss dashboard (agency team) | [Log in as `boss` / `Boss-2026`](https://aetheris-ai-marketing-agency.onrender.com) | Live |
| Client dashboard (Baltic Brew Coffee Co.) | [Log in as `client` / `Client-2026`](https://aetheris-ai-marketing-agency.onrender.com) | Live |
| Original site (old version) | [ai-marketing-agency-1.onrender.com](https://ai-marketing-agency-1.onrender.com) | Live |
| Source code | [AbiyaSiby/aetheris-ai-marketing-agency](https://github.com/AbiyaSiby/aetheris-ai-marketing-agency) | Public |
| Feature pull request | [PR #1: roles, chat, clients, tasks](https://github.com/AbiyaSiby/aetheris-ai-marketing-agency/pull/1) | Merged |
| Render deploy config | [`render.yaml`](render.yaml) | Done |
| Live-site test checklist | [`TESTING.md`](TESTING.md) | Done |
| Screen recording | *link to be added* | Pending |

## How it is built

| Part | What it uses |
|---|---|
| Frontend | Plain HTML, CSS and JavaScript (`index.html`, `styles.css`, `app.js`). No framework, no build step. |
| Backend | None. Everything runs in the browser. |
| Data storage | `localStorage` (key `aetheris.data.v1`). This holds chat, uploads, tasks, clients and lead changes, and it survives a refresh. The 1,000 demo leads are generated the same way on every load, and only changes to them are saved. |
| Login | **Demo login.** Passwords are stored as salted SHA-256 hashes, and the session lives in `sessionStorage` per tab for 8 hours. Because there's no server, this is **not real security**. |
| Deploy | Render **Static Site** (`render.yaml`): no build command, publish directory `.` |

### Demo accounts

| Username | Password | Sees |
|---|---|---|
| `boss` | `Boss-2026` | Agency dashboard (agents, tasks, clients, chats, pipeline) |
| `client` | `Client-2026` | Baltic Brew Coffee Co. client portal only |

## Features

1. **Login with roles.** Each role is sent to its own dashboard after login. The old boss/client tab switcher is removed, and there's a Log out button.
2. **Client ↔ project manager chat.** The client chats from their portal, and the boss replies from the "Client Chats" panel. Unread counts are shown. Messages are saved across refresh and sync live between two tabs.
3. **Lead statuses:**
   - New Lead
   - Proposal Ready
   - **Information** (set from the lead detail view)
   - **Waiting for client** (set automatically when a proposal is approved and sent)
   - **Client** (set with "Mark as won", which also adds the lead to Clients)

   All of these are in the status filter.
4. **Clients section (boss).** Shows each client's name, plan, usage, uploaded files (with previews and downloads), brand details and a link to their chat.
5. **Task assignment.** The boss assigns a task (title + due date, optionally tied to a lead) to an agent. Tasks show on the agent card and in the Task Board, with overdue marking.
6. **Client plan & brand.**
   - An "Upgrade plan" button (demo, no payment).
   - A logo upload in the brand profile.
   - Delivery-brief uploads.
   - All uploads are visible to the boss.
7. **Demo data labels** on the sample leads, agents, stats, clients, messages and deliverables.

## Run locally

Login uses the browser's Web Crypto API, so open the app over `http://localhost`, not `file://`:

```bash
python3 -m http.server 8000
# open http://localhost:8000
```

## Limits (by design, no backend)

- Data is stored per browser. The boss and the client must use the **same browser** to see each other's messages (two tabs work).
- Uploaded images are downsized before they're saved. Large non-image files are stored by name only, because browsers allow about 5 MB of localStorage.
- "Reset demo data" (at the bottom of the boss dashboard) clears this browser's data.

See [`TESTING.md`](TESTING.md) for the live-site test checklist.
