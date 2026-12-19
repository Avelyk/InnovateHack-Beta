# MediQueue

Find services at hospitals and health centers in Cagayan de Oro, check doctor availability and compare reported crowd levels. All service reports are simulated.

## Quick start

1. Install [Node.js](https://nodejs.org/) 22.12 or newer.
2. [Download the ZIP](https://github.com/EthanKhanUzeeee/InnovateHack-Beta/archive/refs/heads/main.zip) and extract it.
3. On Windows, double-click **Start MediQueue.cmd**. On macOS or Linux, open a terminal in the extracted folder and run `node server.mjs`.
4. Open [MediQueue](http://127.0.0.1:4322/) on the same computer. Keep the server running while you use the app.

The compiled site is included. No dependency installation is required to run it. Only the optional Gemini shift summary needs an API key.

Try **Dental** to compare facilities or **View ER hospitals** to see emergency contacts. Phone links dial real numbers. Use the [demo walkthrough](DEMO.md) to explore the staff and city views.

## Walk-in Cutoff Check

A short line can still mean a wasted trip if registration ends before a family arrives. MediQueue compares the traveler’s estimated arrival with the walk-in cutoff that staff report for each service. Families can check another desk before paying the fare. See [the problem, solution and two-trip example](WALK-IN-CUTOFF.md#the-problem).

Launch **Start MediQueue.cmd** and choose a travel time below the service tabs. Each facility shows an estimated arrival and how it compares with registration. Choose **Edit trip** to change one desk, or **Compare trips** for a printable comparison in the same results. Estimates stay in this tab. Changing the starting area clears them. A shared estimate replaces previous per-desk times. Saved or shared visit summaries include your entered trip time.

For a separate pitch rehearsal with example trips already entered, double-click **Start Cutoff Demo.cmd** on [port 4323](http://127.0.0.1:4323/?cutoff). It uses an in-memory board. Open [the cutoff check walkthrough](WALK-IN-CUTOFF.md) for PINs and staff controls. An untouched sample board from before the feature was added loads fresh examples. Older edited reports without cutoffs still require staff updates.

MediQueue helps families in Cagayan de Oro check a walk-in service before leaving home. This is a local demonstration. The facilities and directory contacts are real. **All schedules, services, doctor attendance, notes and crowd reports are examples.** Do not use these reports to make care decisions. Calls and Google Maps links open real destinations. Avoid placing test calls.

The finder lists General Consultation, Prenatal Care, Child Vaccination, Dental, Medicine Refill, Lab Tests and Medical Certificate alongside Pediatrics. **View ER hospitals** opens the emergency contacts for [J.R. Borja General Hospital](https://jrbgh.cagayandeoro.gov.ph/index.php/contact-us) and [Northern Mindanao Medical Center](https://nmmc.doh.gov.ph/contact-us/). The emergency directory is independent of simulated queues and registration cutoffs.

## Open on Windows

1. If using the ZIP, extract it first. Keep the files together.
2. Double-click **Start MediQueue.cmd**. The built app is included. Node.js 22.12 or newer is recommended. No package download is needed to run the included build.
3. If your browser does not open, go to [MediQueue on this computer](http://127.0.0.1:4322). Keep the server window open during the demo. Close that window to stop the server you launched.

You can also run `npm start` from this directory. Open the local URL above, as the HTML file needs the local server. No hosting, API keys or cloud database are required. The app listens only on the loopback address.

## Staff shift handoff

When a clerk takes over, **Staff portal → Shift handoff** shows the current line, registration deadline and pending city check at each desk. A single change appears inline. Expand **Desk history** to trace up to five recent queue, registration and verification events per service. The history works locally. **Review desk** jumps to the controls and **Verify report** opens a request for staff review.

For a Gemini draft, use sample data and an adult staff demo account only.

1. Get a key from a **Free tier** project without billing in [Google AI Studio](https://aistudio.google.com/api-keys). Check [project access and quota](https://aistudio.google.com/rate-limit). A key on a paid project can incur charges. MediQueue cannot determine a key’s billing tier.
2. Close any existing MediQueue server. Double-click **Start Gemini Staff.cmd** and paste the key in the masked prompt. The server uses it for this session. Never put it in a public note, frontend file or chat. For development, the Node server also reads `GEMINI_API_KEY` at startup.
3. Sign in at [Staff portal](http://127.0.0.1:4322/?staff) with **2468**. At Carmen Health Center, set General Consultation to **Very busy**. Open **Shift handoff** and choose **Generate with Gemini**. Compare its suggested order with the time-stamped reports. **Copy handoff** copies the draft and desk facts for staff review. It never publishes a report or answers a city request.

The model is [Gemini 4 Hydrogen](https://aistudio.google.com/docs/models/gemini-4-hydrogen), listed on the [free API tier](https://aistudio.google.com/docs/pricing#gemini-4-hydrogen) as of December 17, 2026. Only an explicit generation request sends numbered desk statuses, times, and recent operational changes to Google. The server excludes facility and service names, contacts, feedback, doctor details, notes, patient searches and locations. The [Interactions API](https://aistudio.google.com/docs/interactions-overview#data-storage-retention) request sets `store: false`. Google may still use free-tier inputs and outputs to improve its products under its [terms](https://aistudio.google.com/docs/terms). Use this for simulated administrative handoffs only. Keep clinical information and personal data out of the demo.

The server reuses an unchanged draft for up to five minutes in memory. Changes to handoff facts invalidate it. A copied draft cannot update itself. If the quota runs out or generation fails, use the local history. There are no automatic retries or model switches.

## Three views to demonstrate

[Patient finder](http://127.0.0.1:4322/) needs no sign-in. [City dashboard](http://127.0.0.1:4322/?city) uses demo PIN **7310**. [Staff portal](http://127.0.0.1:4322/?staff) uses **2468**. For a wall monitor, open [Public display](http://127.0.0.1:4322/?display) in a dedicated browser profile signed out of both staff roles. It rotates every 15 seconds. Print captures the selected service and demo time.

See [the 90-second demo and pilot pitch](DEMO.md) for a rehearsable story that connects all three views.

## Two-minute walkthrough

1. Choose **Child Vaccination** or enter “magpabakuna sa bata” and confirm the proposed service. Choose a starting area from the location menu. Results use approximate straight-line distances.
2. Save a facility with the bookmark. Choose **General Consultation**, open the details for Northern Mindanao Medical Center, then inspect the alternatives. Only current reports for that same service can qualify.
3. Open the same URL in a second tab. In **Staff portal**, choose **Carmen Health Center** and use the shared demo PIN **2468**. Use **For staff** on desktop or the menu on phones to reach the staff portal and city dashboard. The language selector stays in the header.
4. Set the general consultation crowd to **Very busy**. Switch to the patient tab to see the new report. Open **Draft from a message** and try “Wala si doc karon, balik ugma”. Inspect the three notes before publishing.
5. To start over, choose **Reset demo** at the bottom of **City dashboard**. This clears all six sample facility boards, same-day activity, follow-up requests and feedback. Sign out of each role when finished.

## Implementation

- React and Vite serve a responsive patient experience in English, Filipino and Bisaya. The staff workspace is in English. DM Sans, Newsreader and Lucide icons are bundled locally. The [Framer healthcare collection](https://www.framer.com/blog/healthcare-website-design-examples/) informed the layout, especially Curely and WeCare. The opening photograph is [Kimy Moto’s family portrait from Manila](https://www.pexels.com/photo/smiling-mother-and-daughters-hugging-19524029/). The Carmen example uses [a clinic portrait by Tima Miroshnichenko](https://www.pexels.com/photo/8376280/). The staff login uses [Justyn Abacajan’s Davao City portrait](https://www.pexels.com/photo/smiling-female-doctor-outdoors-in-davao-29088257/) under the [Pexels license](https://www.pexels.com/license/). All three photographs are illustrative, bundled locally and imply no endorsement or facility affiliation. The check-up in Carmen is an example, unrelated to the people pictured. No AI-generated image assets are included.
- A small Node server stores example reports in `demo-state.json`, created on the first update. A new Manila calendar day resets the sample reports. Demo time starts at 10:10 AM and moves with elapsed time. After closing, reset the demo to show daytime activity again.
- Server-sent events refresh connected tabs. Brief disconnects keep staff edits in the browser until reconnection. Keep the app open during the outage. Revisions prevent a late edit from overwriting a newer report. An expired session requires signing back into the same facility. This is not an offline installation.
- The server scopes updates to the signed-in demo facility. The shared PINs and city-only reset are for demonstration only. A facility session and city session may coexist. The city account can request verification but cannot publish a facility report. Do not enter personal information. Use one staff session per browser profile.
- Patient searches and coordinates remain in memory. Saved facility IDs, language choice and unsent staff edits use browser storage. Opening Maps, contact references or a telephone link leaves the app. The workspace may sync through OneDrive according to the computer's settings.
- Service matching and announcement drafts use local phrase rules and editable templates. They do not send text to Gemini. They cannot infer clinical urgency reliably. The emergency shortcut is always available from the main screens.

## Interpreting the city dashboard

Every facility and service combination counts once. The coverage number divides running services with a report less than two hours old by all running services. The visits metric divides matches by all answers. Visitors have no account and their responses are unverified. Repeated responses are possible. Missing data appears as a dash. These metrics describe the simulated day only.

The follow-up list prioritizes discrepancies, missing confirmations, outdated crowd reports and very busy services. A new crowd report or a closure from that desk can resolve a request. A note edit alone cannot. The median time to respond covers resolved requests only. Very busy services can still appear under Review after verification. These are distinct from unanswered requests. The service filter changes the matrix only. CSV always exports all 34 service reports, including aggregate feedback and excluding notes.

A voluntary response sends the selected facility, service, report version, demo day and yes or no. The local file holds counts, the latest flag time, the daily requests and up to 500 recent activity entries. No patient name or identifier is required. Avoid entering private information. Downloaded summaries can include the chosen service, public notes, contact details and directions. Keep them private. Recheck before traveling because saved files cannot receive changes.

## Development

Run `npm ci` to install the locked build dependencies if needed. Run `npm test` for model and API checks and `npm run build` after editing the UI. Tests simulate Gemini responses without an API key or external calls. Restart the server after editing server code or the shared service model. The `dist` folder contains the compiled frontend. Keep `server.mjs`, `launch.mjs`, `gemini.mjs` and the `src` folder with it.

See [Product review and pilot assumptions](PRODUCT-REVIEW.md) for the proposal decisions, unresolved research and directory sources.

