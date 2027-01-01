# MANA Health: Dental College & Hospital Management (MVP)

A prototype for staff and students. Built with Expo (React Native) and TypeScript, so one codebase runs on Android, iOS, tablets and the web.

The MVP has **no backend**. All data is demo data stored on the device. **More → Reset demo data** restores it (admins only).

## Run it

```bash
cd mana-hms
npm install          # first time only
npx expo start       # then press: w = web, a = Android emulator
```

| Where | How |
|---|---|
| **Laptop browser (phone view)** | Press `w`. In Chrome press F12, then Ctrl+Shift+M, and pick an iPhone or Pixel. Widen the window to see the tablet layout (from 640 px) and the desktop layout (from 1024 px). |
| **Your Android or iPhone** | Install **Expo Go** from the Play Store or App Store. Scan the QR code in the terminal with Expo Go on Android, or with the Camera app on iPhone. The phone and laptop must be on the same Wi-Fi. If that doesn't connect, run `npx expo start --tunnel`. |
| **Android emulator** | Install Android Studio, create a virtual device, start it, then press `a`. |
| **iOS simulator** | Needs a Mac. On Windows, use Expo Go on a real iPhone. |
| **Installable app** | `npx eas-cli@latest build -p android` or `-p ios` builds in Expo's cloud. No Mac needed. |

If saved changes don't show up, press `r` in the terminal to reload, or restart with `npx expo start --clear`. File watching can be unreliable inside OneDrive folders.

## Demo users

On the sign-in screen, pick any user to see the app as that role:

- **Intern** (Rohan, Isha, Karan): sees **only patients attached to them**; registers patients, records visits, books appointments, collects fees. A patient is attached to an intern when the intern registers or treats them, when an appointment is booked with them, or when a PG/faculty/admin attaches them (patient file → Attached interns → Manage).
- **PG** (one per department): verifies intern records in their department
- **Faculty / HOD**: gives final approval in their department
- **Admin**: accounts (including bulk intern batches), inventory, campaigns, and all reports and messages. **Admin settings** has 21 reports to download as Excel or PDF (defined in `src/lib/adminReports.ts`), including an access log of who opened, printed or downloaded each record (`src/lib/accessLog.ts`). Its **Masters** section sets up each form: dropdown options, which standard fields are shown or required, and added fields (`src/lib/masters.ts`), plus departments. Admins can edit and delete every kind of record. The store logs each change by itself (`src/lib/changeLog.ts`), edits and deletions ask for a comment (`askReason` in `src/components/pickers.tsx`), and deleted records can be restored from **Deleted records**. HODs can view inventory and campaigns.

**Sign-off chain:** Intern records → PG verifies → Faculty/HOD approves. Either reviewer can return a record with a comment. The intern corrects it and resubmits.

**Patient ID:** `DDMMYYYY` plus the patient's number for that day. For example, the first patient on 10 Dec 2026 is `1012202601`.

## Code layout

```
src/
  app/                 screens (Expo Router: one file per screen)
    login.tsx          demo sign-in / role switcher
    (app)/_layout.tsx  signed-in shell: bottom nav on phones, sidebar on tablet/desktop
    (app)/dashboard.tsx, inbox.tsx, more.tsx
    (app)/patients/    list, register (new), patient file ([id])
    (app)/visits/      record/correct visit (new), visit record + sign-off ([id])
    (app)/schedule.tsx, appointments/   appointment book, booking/rescheduling
    (app)/billing/     dues & payments, collect, receipt, fee master
    (app)/plans/, files/, consent/, rx-templates.tsx
    (app)/reports.tsx, sms/                         reports, messages
    (app)/admin/       users, inventory, campaigns
  components/          ui.tsx (design system), nav.tsx, domain.tsx
  data/                types, master data (departments, users, fee list), demo seed
  lib/                 formatting, sign-off workflow, access (intern visibility), billing ledger, files, printing, theme
  store/               app state (Zustand); the only place a real API will plug in
```

## Phases

1. **Phase 1 (done):** patient master, registration, patient file with history, visit records (vitals, clinical notes, diagnosis, procedures and fees, prescription, referral, follow-up), the sign-off workflow and inbox, and responsive layouts for phone, tablet and desktop. Interns see only their attached patients.
2. **Phase 2 (done):**
   - **Schedule:** a day view per department, check-in → start visit, reschedule, cancel, no-show, and a "Follow-ups to book" list
   - **Billing:** patient accounts (billed, paid, concession, due), collecting payments (Cash/UPI/Card/Insurance), printable receipts, and a fee master that admins and HODs can edit
   - **Treatment plans:** procedures with an estimate and progress, and booking an appointment for any step
   - **Files:** attachments (X-ray, report, photo, case paper PDF) from camera, gallery or file
   - **Consent forms:** templates with finger/mouse signature capture, plus print
   - **Prescription templates,** applied with one tap in the visit form, and printable prescriptions
3. **Phase 3 (app features done):**
   - **Reports:** visits and collections per day, department load, procedures, payment modes, patient sources, sign-off turnaround, and an intern logbook. Each chart has a table view, and reports print to PDF or (on web) download as CSV. Interns see only their own logbook.
   - **Messages:** SMS/WhatsApp templates, bulk reminders (tomorrow's appointments, follow-ups due, payment dues), messaging a single patient from their file, and delivery status with retry. *Delivery is simulated.*
   - **Accounts:** create, edit and deactivate staff and student logins, and add a whole intern batch by pasting names
   - **Inventory:** stock levels, reorder alerts, expiry tracking, receive/issue/adjust stock, and a movement history
   - **Campaigns:** camps, school screenings, awareness drives and recalls, with progress, budget per person, invitations, and patients linked through "Came from" at registration
4. **Next:** a real backend (database, logins, file storage, SMS gateway). The choice is pending.
