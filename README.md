# Math Quest

A free math adventure game for students from Grade 2 through high school. Bolt the robot travels across five worlds to win back the Number Crystals from the Muddle King, answering math questions to beat monsters and bosses.

- **Adventure:** 5 worlds, 30 stages and 5 bosses, with story scenes and an ending certificate
- **Stars:** 3 stars for 90% correct, 2 for 70%; each boss needs 12 stars from its world
- **Pacing:** 2 new stages a day by default (about a month); teachers can change this
- **Coins and Workshop:** earn coins for correct answers and spend them on weapon, armor and energy upgrades
- **Free practice:** endless mode with teacher-chosen topics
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
