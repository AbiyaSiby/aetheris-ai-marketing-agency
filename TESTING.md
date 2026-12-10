# Live-site test checklist

Run these on the deployed Render URL in **one browser** (Chrome or Edge). Use **two tabs**: Tab A is the boss and Tab B is the client.

Before you start, scroll to the bottom of the boss dashboard and click **Reset demo data**. The app never sends real emails and never takes payments.

## 1. Login & roles
- [ ] Opening the site shows the login page with a "Demo login" label. There is no boss/client tab switcher.
- [ ] `boss` / `wrong` shows "Wrong username or password."
- [ ] Tab A: `boss` / `Boss-2026` opens the agency dashboard. The header shows "Agency Boss · BOSS" and **Log out**.
- [ ] Tab B: `client` / `Client-2026` opens only the Baltic Brew client portal. There is no pipeline, agents or Clients section, and no way to switch to the boss view.
- [ ] Refresh both tabs. Each stays logged in as its own role.
- [ ] **Log out** returns to the login page. Log back in to continue.

## 2. Chat
- [ ] Tab B: send "Test from client". It appears in the client chat.
- [ ] Tab A: Client Chats shows the message with an unread badge on Baltic Brew.
- [ ] Tab A: reply "Test from boss". The reply appears in Tab B without a refresh, or after one.
- [ ] Refresh both tabs. All messages are still there.
- [ ] Tab A: in Clients, click **Open chat** on another client. The chat panel scrolls into view with that client selected.

## 3. Lead statuses
- [ ] The status filter lists All, Proposal Ready, New Lead, **Information**, **Waiting for client** and **Client**, each with a count.
- [ ] Proposal Ready → **View / Edit Proposal** → **Approve & Send**. You see a "Demo — no email sent" notice, the lead moves to *Waiting for client*, and "Proposals Ready" goes down by 1.
- [ ] Waiting for client → **Mark as won**. The lead moves to *Client*, appears in the Clients table ("won from LD-…"), and MRR goes up.
- [ ] Any lead → **Info** opens the lead detail view. Add notes and click **Set status: Information**. The lead now shows under the *Information* filter, and the notes are still there when you reopen it.
- [ ] Search "FinTech" filters the table. **Show 50 more** loads more rows.

## 4. Clients section (boss)
- [ ] Each row shows the name, plan, usage (Img / Copy / Video), files, brand details and Open chat.
- [ ] **View files** on Baltic Brew lists the uploads with image previews and Download buttons.

## 5. Task assignment
- [ ] Click **+ Assign task**. Pick Julian, enter the title "Winter hooks", lead `LD-1002` and a due date, then click Assign. The task appears on Julian's card and in the Task Board.
- [ ] Assigning a task with an invalid lead ID (e.g. `LD-9999`) shows "Lead not found".
- [ ] **+ Assign** on an agent card opens the form with that agent already chosen.
- [ ] A due date in the past shows **Overdue**. **Mark done** and **Delete** both work and are still applied after a refresh.

## 6. Client plan, logo & uploads
- [ ] Tab B: **Upgrade plan** → choose Platinum → **Confirm**. The plan card shows PLATINUM and the limits go up. Tab A sees the new plan in Clients, plus a notice in the chat.
- [ ] Tab B: **Welcome Profile & Plan Setup** → upload a PNG/JPG logo. A preview appears. Click **Save**. The logo shows next to the portal title, and Tab A sees it in Clients and View files.
- [ ] Tab B: attach a photo, add text, and click **Send Brief**. It shows under "Active Briefs", and Tab A sees it in View files.
- [ ] Top-up buttons add to the limits and show "Demo — no payment taken".

## 7. Demo data & no email
- [ ] "DEMO DATA" labels show on the sample stats, agents, leads, clients, tasks, messages and deliverables.
- [ ] **Sync Sheet & Send Daily Brief** opens a brief that says it was NOT emailed. No email arrives.

## 8. General
- [ ] Phone width (~390 px): login, the client portal and chat are usable.
- [ ] No red errors in the browser console (F12).
