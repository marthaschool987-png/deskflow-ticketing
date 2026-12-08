# Video outline (5–8 minutes)

Use this as a demonstration plan, not as a claim that a recording already exists. Explain the code in your own words and base the reflection on your experience.

1. **0:00–0:45 — Need and proposal:** Explain who needs the help desk and quote your approved project goal. Identify the user and administrator roles.
2. **0:45–2:00 — User workflow:** Sign into the User portal. Create a ticket with meaningful details. Show it in the list, edit it, and demonstrate search or filtering.
3. **2:00–3:15 — Admin workflow:** Sign out and enter the Admin portal. Open the same ticket, mark it In progress, add a note, and then resolve it. Sign back in as the user to show the result.
4. **3:15–5:00 — Full-stack trace:** Open `src/main.js` and find the ticket form submit handler and `api()` fetch helper. Open `server/app.js` and show `POST /api/tickets`, authentication, validation, the SQL INSERT placeholders, and the JSON response. Show the users/tickets foreign key in `server/schema.sql`. Explain how the UI re-fetches and renders saved data.
5. **5:00–6:00 — Validation and persistence:** Demonstrate a rejected invalid form; explain the independent server checks. Restart the server, sign back in, and show the ticket persists. Explain that sessions expire on restart while database records remain.
6. **6:00–7:30 — Honest reflection:** Compare the result with your approved proposal. Which parts met it? What was difficult for you to understand or implement? What did you change after testing? What did you add or omit? Explain the AI assistance accurately. Mention limits such as no email notifications or file attachments if relevant to your actual proposal.

Finish by showing setup instructions and your actual repository history. Do not invent challenges, work dates, instructor approval, or personal contributions.
