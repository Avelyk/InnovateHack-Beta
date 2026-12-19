# MediQueue Walk-in Cutoff Check

**The clinic is open. Can the first ride make it?**

## The problem

MediQueue already tells families whether a service is running, whether a doctor is in and how busy the line is. A clinic can still be seeing patients after it stops accepting new walk-ins. A caregiver relying on one shared ride, or a worker with a short break, could spend the fare and lose a day’s pay before finding out that registration has ended.

## The solution

MediQueue adds one question to the existing finder. **If we leave now, will we arrive before registration ends?** Staff publish a walk-in cutoff for each service separately from closing time. A family or barangay worker estimates the whole trip to each desk, including the wait for a ride, transfers and walking.

## How the cutoff check changes the decision

MediQueue adds travel time to the current time, compares the estimated arrival with the reported cutoff and shows the difference in minutes. In this fictional example, both clinics have short lines and the family leaves at 10:10 AM.

| Registration desk | Travel time | Arrival | Register before | Result |
| --- | ---: | ---: | ---: | --- |
| Carmen Health Center | 75 min | 11:25 AM | 11:00 AM | 25 minutes late |
| J.R. Borja General Hospital | 90 min | 11:40 AM | Noon | 20 minutes to spare |

The family can call the second desk before spending money on the trip. If information is missing or stale, MediQueue prompts a check. Even an early arrival cannot guarantee a place. A barangay worker can read the comparison aloud or print it for someone without a smartphone.

If the first ride consistently arrives at 11:25 AM, the city can also test a later cutoff on screen. Moving it from 11:00 to 11:40 would give riders 15 minutes to register. The clinic decides whether staffing allows the change. The pilot will measure whether fewer people miss registration than with a dated notice alone.

## How is this different from Google Maps?

Google Maps [estimates travel time](https://support.google.com/maps/answer/144339?hl=en) and can show [service hours](https://support.google.com/business/answer/9876800?hl=en) and [busyness](https://support.google.com/business/answer/6263531?hl=en). MediQueue uses the travel time you enter and compares it with the cutoff reported by staff for a specific service today. A short line at a building says little about whether the vaccination desk is still registering walk-ins.

Use Maps for the route. Include the wait for a shared ride and the walk to the desk in your estimate. If a clinic consistently publishes an accurate cutoff, Maps and that notice may be enough. The pilot tests whether same-day updates help when a desk changes its hours or fills early.

## Try the example

For the quickest pitch, open **MediQueue Walk-in Cutoff Check - Decision Lab.html** in your browser. It works offline. Try a later cutoff, change support costs and test the pilot worksheet. Only use aggregate counts. Print before closing to keep a copy.

## Start in the main website

Use **Start MediQueue.cmd** and open [Find care](http://127.0.0.1:4322/). Choose General Consultation and try **75 min** under the service tabs. Look for the arrival line on each facility. Use **Edit trip** for a different ride or **Compare trips** to print two options together. The finder keeps your search and filters when you return. The site uses your estimate, including transfers and walking. It does not compute a route. A new shared time replaces all individual edits. Changing your starting point clears the times.

## Rehearse the working app

Extract the ZIP first. On Windows with Node.js 22.12 or newer, double-click **Start Cutoff Demo.cmd** inside the MediQueue folder. No package installation or network connection is needed. Keep the server window open. Closing it clears that rehearsal's reports. A new rehearsal starts at 10:10 AM. The normal launcher's reports are separate. If the browser doesn't open, use the links below.

1. Open [Family](http://127.0.0.1:4323/?cutoff), [City](http://127.0.0.1:4323/?city) and [Staff](http://127.0.0.1:4323/?staff) in three tabs. City PIN **7310**. Staff PIN **2468** for **Carmen Health Center**.
2. Show the family screen first. Both example desks have short lines. At 10:10 a 75-minute trip misses the 11 AM cutoff. A 90-minute trip to the other desk arrives before noon. Use the current demo clock if time has moved on. Switch languages or print a copy for a family without a phone.
3. In City, show the first ride arriving at 11:25. A 40-minute extension would leave a 15-minute margin. Change the arrival to model another ride. No public schedule changes here. The CSV includes cutoff and report time.
4. In Staff, use **Set cutoff** under General Consultation. Publish 11:50 AM as a fictional change authorized by the host. Return to Family. The assessment updates automatically. Try **Mark cutoff unknown** to show what happens if nobody can verify intake. The first-ride test is a planning example. It never moves registration automatically.
5. Close with the four-week pilot request on page 6 of the brief. Use the offline worksheet to show how the business would earn money and what evidence would justify expansion.

## Rules for the simulation

The comparison uses each family's own minutes from now to the registration desk. Preset times are examples. Choose a fresh estimate for each facility. The app makes no booking or clinical recommendation. The clinic phone numbers are real directory entries. Do not call during a demo or enter patient details.

A service stops appearing as available once its reported walk-in cutoff passes. To extend registration, the desk sets a later cutoff within service hours. A running service with no cutoff needs confirmation before travel. Reports may go stale sooner than the stated cutoff. MediQueue requires both the cutoff and the crowd report to be less than two hours old at arrival for a favorable result. A busy desk can fill early. Any note, very busy line, missing required doctor confirmation or less than 15 minutes of margin prompts an extra check. The language, safety and timing rules need host review.

The regular finder compares current service reports. A displayed service closing time alone does not confirm that a new walk-in can register. MediQueue adds the travel check. The printed slip cannot receive changes. Recheck before leaving.

## Field questions before building further

- **Caregiver** — Tell me about your last routine visit. When did you have to commit to the trip? What did you spend? What happened at registration? How did you find out?
- **Registration lead and backup** — Show us the last time intake ended. Was the reason a clock time, a limit on people, supplies, staff or something else? Who could publish a change during a rush?
- **Barangay worker** — What is the first reliable arrival at the desk on a normal day and on a difficult day? How could someone check without a phone? What would this task displace?
- **Buyer** — What do you already spend to handle repeat inquiries and missed visits? What would a clear notice solve? Who has authority to test a later window and pay for ongoing support?

Ask for examples before showing the feature. Count failures by reason and track unresolved plans as well as registrations. If capacity runs out first, focus on a staff-confirmed accepting or full status. If a notice is equally effective, keep the notice.
