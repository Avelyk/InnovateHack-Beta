# MediQueue | A 90-second city pilot pitch

**Opening line**  
Before Nanay gets on a jeepney for her check-up, how can she know whether the doctor is in?

## Set up before presenting

Launch **Start MediQueue.cmd**. Arrange three browser tabs in this order. All can run in one browser profile on the same machine. The patient tab requires no login.

1. [Patient finder](http://127.0.0.1:4322/) with **General Consultation** selected.
2. [City dashboard](http://127.0.0.1:4322/?city) with demo PIN **7310**. Choose **Reset demo** at the bottom before the rehearsal, then return to the top. This clears all sample edits and feedback.
3. [Staff portal](http://127.0.0.1:4322/?staff) with **Carmen Health Center** selected and demo PIN **2468**.

If a second monitor is available, put the [public display](http://127.0.0.1:4322/?display) on it and pause on General Consultation. Keep the on-screen demo labels visible. Do not call any listed number or enter patient information.

## Live demonstration

| Time | On screen | Suggested narration |
| --- | --- | --- |
| 0–15 seconds | Choose **Compare care in Carmen** below the directory and open Carmen Health Center. | “Imagine you’re taking Nanay for her check-up. From home, you can compare the health center and hospital in Carmen, see where a doctor is in and check when the desk last reported the line. These are simulated reports.” |
| 15–30 seconds | Scroll to the visit question. Select **No, flag it**. | “A visitor already at the clinic sees a long line. They can flag the mismatch without providing a name. Their report goes to the city for review. It cannot change what other families see.” |
| 30–45 seconds | Switch to City dashboard. Open the Carmen visitor flag under **Review** and click **Request update**. | “The city can see the specific service that needs a check. It asks the front desk that controls that report.” |
| 45–60 seconds | On Staff portal choose **Verify report**, select **Very busy**, leave Doctor in checked, and publish. | “The desk confirms the doctor is still there, but the line is now very busy. One update answers the city, updates the public display and reaches the family.” |
| 60–75 seconds | Switch back to the patient tab. Show **Less busy nearby**. Open **Save a visit summary**, choose a backup and download. | “You and Nanay can now compare the same service elsewhere and keep both phone numbers offline. A two-hour expiry prevents an old crowd report from qualifying as a fresh alternative.” |
| 75–90 seconds | On City dashboard open **Resolved** and point to the response time and CSV export. | “We are asking for a four-week pilot at one health center. We will measure whether staff can keep reports current and whether patients find what they expected when they arrive.” |

If a request disappears from Sent, open Resolved. A newly verified service can remain in Review because a very busy line still warrants attention.

## Optional shift change

Launch with [the Gemini setup](README.md#staff-shift-handoff) before presenting. Pause just after the city requests an update. In Staff portal, choose **Shift handoff → Generate with Gemini**. Show how the incoming clerk can compare a suggested first check with the underlying city request and line history. Choose **Verify report** to continue the staff demonstration. After publishing, reopen **Shift handoff** to show how the line changed and when the city check was completed. The timestamped history also works without a key.

## The offer to a city health office

Start with a single walk-in service, a designated registration lead and a relief clerk. Have the center verify the directory, public notes, status definitions, schedule and emergency wording. Offer onboarding, staff training, the patient finder, a printable community display and a weekly service coverage review. The city chooses whether the evidence supports expansion.

Measure current crowd coverage throughout clinic hours, rather than using a single dashboard snapshot. Sample arriving visitors consistently and record how many declined to answer. Record staff time to publish an update and how many phone inquiries the front desk handles. Compare against a baseline period at the same clinic. Do not count clicks as avoided trips.

The proposal’s initial targets are current reports for 80% of clinic hours, matching reports for at least 8 in 10 respondents and a median staff update time of 10 seconds or less. The local demo has no validated outcomes or purchase commitments. Validate the outcomes before pricing a citywide contract.

## Questions from judges

**Why would staff keep this updated?**  
Confirmation lasts until closing, crowd reports expire separately and the city can request attention only where needed. The pilot tests whether the effort is manageable. If it is not, publish schedules with a call-first reminder until staff can maintain live status.

**Why would a city buy this?**  
A public directory answers where a clinic is. This product adds a daily process for finding and correcting missing or conflicting service information. A potential commercial model is a city subscription for onboarding, reporting, support and maintenance, with free patient access. Pricing and procurement still need validation.

**What is automated?**  
Service matching and announcement drafts use local phrase rules. Staff can optionally ask Gemini to prioritize desk checks and summarize changes using numbered sample reports. Only staff publish changes. The demo makes no clinical assessment. The patient and public displays use the same timestamps. Only the Gemini draft requires an external API key.

**What is left for a pilot?**  
The local demo uses shared credentials, example times and a same-day local data file. A real deployment would need individual accounts, controlled access, reviewed retention and backup practices, a durable audit trail, clinical and language review, verified facility data and a tested multi-device service. No real health agency integration is implied.
