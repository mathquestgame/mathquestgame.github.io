# Math Quest

A free math adventure game for students from Grade 2 through high school. Bolt the robot travels across five worlds to win back the Number Crystals from the Muddle King, answering math questions to beat monsters and bosses.

- **Adventure:** 5 worlds, 30 stages and 5 bosses, with story scenes and an ending certificate
- **Stars:** 3 stars for 90% correct, 2 for 70%; each boss needs 12 stars from its world
- **Pacing:** 2 new stages a day by default (about a month); teachers can change this
- **Coins and Workshop:** earn coins for correct answers and spend them on weapon, armor and energy upgrades
- **Free practice:** endless mode with teacher-chosen topics
- **Class codes:** teachers create a class and share a 6-character code; students join with a nickname, and a class dashboard shows each student's crystals, stars, accuracy, weakest topic and last played date
- **25 topics:** from adding and telling time to quadratics, trig and logarithms
- **Privacy:** no accounts and no personal data; progress stays in the browser, and save codes move it between devices

## Play

Open `index.html` in any browser, or visit the GitHub Pages site for this repository.

## Edit

Everything is in `index.html`:

- `BANDS`: the problem generators. Each topic has a `g(d)` function that returns a question for difficulty `d` (1 to 3).
- `WORLDS`: world names, colors, scenery, monsters and bosses.
- `SC`: the story scenes.
- `GEAR` and `COST`: upgrade names, stats and prices.
- `API` and `PUB`: the Supabase project URL and its publishable key. The publishable key is meant to be public.

## Class server (Supabase)

Class data lives in a free Supabase project, in a private `app` schema that the API does not expose. The game can only call these functions, and each one checks a class code, student key or teacher key:

| Function | Who calls it | What it does |
|---|---|---|
| `mq_create_class(name)` | Teacher | Makes a class, returns its code and a secret teacher key |
| `mq_join_class(code, nick)` | Student | Joins with a nickname, returns a private student key |
| `mq_sync(student, key, data)` | Game | Saves the student's progress summary (max 8 KB) |
| `mq_leave(student, key)` | Student | Leaves and deletes their class data |
| `mq_report(teacher_key)` | Teacher | Returns the roster and progress |
| `mq_remove_student(teacher_key, student)` | Teacher | Removes one student |
| `mq_delete_class(teacher_key)` | Teacher | Deletes the class and all its student data |

Keys are stored only as SHA-256 hashes. Limits: 100 students per class, nicknames of 1 to 20 letters and numbers.

Supabase pauses free projects after about a week with no activity. If class features stop working after a break, restore the project from the Supabase dashboard.
