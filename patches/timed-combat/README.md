# Blackglass Cut: timed combat

Target a visible hostile automatically and step into reach to charge a strike. You can still move while charging. Enemies charge their actions and must still be in reach at the end; Q guards, F toggles auto-strike, and the map pauses combat. Regroup near the cave entrance if defeated, with no inventory changes. This first in-game encounter uses the existing Wick and Quarry Minotaur actors. Hunting at Alder Crossing still uses manual archery. No changes to equipment, quests, cinematic monsters or other areas.

Run the deterministic clock regression tests with `node patches/timed-combat/qa/clock.test.mjs`.
