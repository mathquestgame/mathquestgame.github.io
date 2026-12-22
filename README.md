# Math Quest

A free math adventure game for students from Grade 2 through high school, in a dark fantasy style, with a 3D world. An armored Seeker travels across five lands to reclaim the Sigils of Order from the Hollow King, answering math questions to defeat shadowy creatures and bosses.

Play it at https://mathquestgame.github.io

- **Explore in 3D:** run through the hub town of Haven and five lands. WASD or arrows to move, Shift to sprint, Space to roll, J or click for the sword, F to cast, E to talk, drag to turn the camera. Phones get a joystick and buttons. Older devices can use low graphics or the classic 2D map
- **Action combat:** foes chase and strike in real time, and red rings show where a blow will land. Answering a math question casts a spell; time slows while you work it out. A correct spell also breaks a guardian's ward for three sword strikes
- **Class parties:** 2 to 4 classmates team up to defeat the champion of each land. Nicknames and preset messages only, no typed chat
- **Adaptive difficulty:** each skill moves between levels 1 and 5 as you answer, and weaker skills come up more often
- **Adventure:** 5 lands, 30 guardians and 5 bosses, with story scenes and an ending certificate. Guardians block the path until beaten, and a sealed gate guards each boss
- **Lessons:** the Scholar and every guardian offer a short lesson with worked examples and a practice question; the Quest log shows a learning roadmap of skill cards with accuracy and badges (New, In progress, Mastered)
- **Stars:** 3 stars for 90% correct, 2 for 70%; each boss needs 12 stars from its world
- **Pacing:** 2 new stages a day by default (about a month); teachers can change this
- **Side quests:** characters marked with a gold ! give quests: find a lost item in each land, drive off creatures, open chests, keep a streak, practice in lessons. A ? means a quest is ready to turn in for coins
- **Companions:** the Beastkeeper in Haven gives a free starter pet (Ember Kit, Mossling or Pebblepup). It follows you around the world and helps in battle. Three more can be adopted with coins
- **Levels:** correct answers, lessons and chests give XP; your level shows in the header and in battle
- **Coins and the Forge:** earn coins for correct answers and spend them on weapon, armor and amulet upgrades
- **Free practice:** endless mode with teacher-chosen topics
- **Class codes:** teachers create a class and share a 6-character code; students join with a nickname, and a class dashboard shows each student's Sigils, stars, accuracy, weakest topic and last played date A "Skills by standard" table shows every student's level (1–5) and accuracy in each Common Core skill, with a class average row, and copies into a spreadsheet. Teachers can also set a "Class focus": a few skills and an end date, after which students' spells and practice lean toward those skills.
- **45 skills matched to Common Core standards**, many with word problems: from adding and telling time to quadratics, trig and logarithms
- **Privacy:** no accounts and no personal data; progress stays in the browser, and save codes move it between devices (grade, gear, stars, coins and pets; older codes still work)

## Play

The 3D world needs a web server (browsers block it when the file is opened directly; the 2D map is used instead). Run any static server in this folder, or visit the GitHub Pages site for this repository.

## Edit

The rules, questions, story and 2D map are in `index.html`. `world3d.js` is the 3D world and combat, `fx.js` makes the skies, trees, buildings, water, particles and final image, `gear.js` dresses the characters, and `party.js` handles class parties. In `index.html`:

- `BANDS`: the problem generators. Each topic has a `g(d)` function that returns a question for difficulty `d` (1 to 5) and a `std` label for its standard.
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
| `mq_party_host(student, key, area)` | Student | Starts a party, or keeps it open |
| `mq_party_list(student, key)` | Student | Lists open parties in their own class |
| `mq_party_join(student, key, party)` | Student | Joins a classmate's party (4 players at most) |
| `mq_party_leave(student, key)` | Student | Leaves; a leader leaving closes the party |
| `mq_remove_student(teacher_key, student)` | Teacher | Removes one student |
| `mq_delete_class(teacher_key)` | Teacher | Deletes the class and all its student data |

Keys are stored only as SHA-256 hashes. Limits: 100 students per class, nicknames of 1 to 20 letters and numbers.

Parties talk over Supabase Realtime broadcast in a room with a random id that only classmates are given. The free plan allows 2 million messages a month and 100 a second, roughly a dozen party-hours a month.

Supabase pauses free projects after about a week with no activity. If class features stop working after a break, restore the project from the Supabase dashboard.

## Credits

All art is CC0 (public domain): base character and animations from Quaternius (Universal Animation Library), ground textures and sky from Poly Haven. The 3D engine is three.js (MIT).

When you change any of the script files, raise the `?v=` number in `index.html` and `world3d.js` so browsers fetch the new version.
