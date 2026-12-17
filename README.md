# Math Quest

A free math adventure game for students from Grade 2 through high school, in a dark fantasy style. A hooded Seeker travels across five lands to reclaim the Sigils of Order from the Hollow King, answering math questions to defeat shadowy creatures and bosses.

Play it at https://mathquestgame.github.io

- **Explore:** walk around the hub town of Haven and five lands (arrow keys, WASD, tap to walk, or the on-screen pad on phones). Talk to characters, open riddle-locked chests and run into roaming creatures; every encounter is a math battle
- **Adventure:** 5 lands, 30 guardians and 5 bosses, with story scenes and an ending certificate. Guardians block the path until beaten, and a sealed gate guards each boss
- **Lessons:** the Scholar and every guardian offer a short lesson with worked examples and a practice question; the Quest log shows a learning roadmap of skill cards with accuracy and badges (New, In progress, Mastered)
- **Stars:** 3 stars for 90% correct, 2 for 70%; each boss needs 12 stars from its world
- **Pacing:** 2 new stages a day by default (about a month); teachers can change this
- **Side quests:** characters marked with a gold ! give quests: find a lost item in each land, drive off creatures, open chests, keep a streak, practice in lessons. A ? means a quest is ready to turn in for coins
- **Companions:** the Beastkeeper in Haven gives a free starter pet (Ember Kit, Mossling or Pebblepup). It follows you around the world and helps in battle. Three more can be adopted with coins
- **Levels:** correct answers, lessons and chests give XP; your level shows in the header and in battle
- **Coins and the Forge:** earn coins for correct answers and spend them on weapon, armor and amulet upgrades
- **Free practice:** endless mode with teacher-chosen topics
- **Class codes:** teachers create a class and share a 6-character code; students join with a nickname, and a class dashboard shows each student's Sigils, stars, accuracy, weakest topic and last played date
- **25 topics:** from adding and telling time to quadratics, trig and logarithms
- **Privacy:** no accounts and no personal data; progress stays in the browser, and save codes move it between devices (grade, gear, stars, coins and pets; older codes still work)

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
