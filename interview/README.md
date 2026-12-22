# The Workshop Interview

A tap-to-answer interview that Jake and Jared each fill out on their own phone. The answers show where they overlap and point to the best first project.

- Each person opens their own private link: `.../interview/?who=jake&k=<key>`. The links aren't stored in this repo.
- Questions live in `questions.js`. Change them there; bump `INTERVIEW_VERSION` if the meaning of a question changes.
- Answers save as you go to the browser and to Supabase (project "workshop").

## How saving works

- Table `interview_responses` holds one row per person (`answers` is JSON keyed by question id, using the choice text).
- The page only calls two database functions, `save_interview` and `load_interview`. Both check the link key against a hash in `interview_people`.
- Row level security is on with no policies, so the public key in `app.js` can't read or change the tables directly. Nobody can read the other person's answers from the browser.
- To make a new link for someone: pick a long random key, store `sha256(key)` in `interview_people.key_hash`, and share `?who=<name>&k=<key>`.
