# Breach & Clear

Top-down tactical shooter for iPhone (landscape). Plain HTML/JS, no libraries, works offline once opened.

- Open `/breach/` on the site in Safari → Share → Add to Home Screen.
- Left thumb: move. Right thumb: aim, push to the edge to fire. Buttons: Breach/Defuse, Reload, Swap, Flash, Frag.
- 3 missions: hostage rescue, HVT + extraction, timed bomb defusal. Stars, ranks and unlocks are saved on the device.
- `sw.js` only manages caches named `breach-*`, so it doesn't affect the other apps on the site.

## v2 — Infinity & Armory
- **Infinity**: Assault (endless random floors, boss every 5th), Defend (endless waves), Daily challenge.
- **Coins** from kills (streak multipliers, tactical/knife bonuses), floor/wave clears, missions, achievements, daily login.
- **Armory**: 17 guns, upgrades, attachments, kill-earned skins, 5 ammo types, smoke/claymore, armor, perks, pouches.
- Kill streaks: UAV and airstrike. Power-up crates. New enemies: shield, sniper, rusher, boss.

## v4 — First-person 3D
- New default view: first-person 3D rendered with three.js r149 (`three.min.js`, MIT licence, stored locally so it works offline). Top-down view is still in Settings.
- Same game logic, missions, Infinity, coins and Armory. Minimap, aim-down-sights (scope on the Hammer .50), damage direction, enemy alerts, objective markers.
- Touch: left stick moves, drag right side to look, FIRE button in the bottom corner (hold to shoot, slide to keep turning), buttons in rings around it.

## v5 — Smarter enemies, more missions, more to earn
- Enemies take cover behind crates and furniture, crouch to reload and peek out to shoot. One flanks while the others give covering fire; they throw grenades and shout callouts ("Reloading!", "Grenade!", "Flanking!"). You can hear their footsteps.
- A stunned enemy with nobody nearby may surrender: walk up to arrest him (+40).
- Hit reactions: flinch, headshot stagger, bodies fall the way they were shot, helmets fly off on headshot kills. Kill cam after you die.
- Two new missions: Bank (hostage rescue in the rain) and Oil rig (night raid, helipad extraction). Weather and time of day: dawn, dusk, night, rain.
- Furniture in buildings (desks, shelves, sofas, plants, barrels), ceiling lamps that light the room and sometimes flicker, bullet holes and scorch marks on walls, dust puffs.
- Gun levels and challenges, new skins (Carbon, Crimson). Daily missions (3 a day). Bounty target in Infinity. Gun Game mode.
- Per-gun sounds, indoor echo, magazine sounds, slow motion on the last kill, vibration where supported (Android; iPhone Safari doesn't allow it).
- Graphics quality lowers itself if the phone can't keep up. One-minute tutorial on the first mission.

## v6 — Graphics, stealth, gyro
- Graphics setting: Auto / Low / Medium / High. High adds bloom, colour grading and flashlight shadows; Auto starts at Medium and adjusts to your phone's speed.
- New look: textured floors and walls (carpet, tile, wood, concrete, brick, wallpaper), dark corners and soft shadows under people and objects, sky with stars, moon and skyline, sea around the oil rig. Outdoors: cars, fences, street lamps, dumpsters, pipes and a crane on the rig.
- Breakable windows. Muzzle flashes, gun smoke, 3D shell casings, red mist on hits, rain splashes.
- New soldier models with joints, a running animation and different gear for each enemy type. Gloves, red-dot and iron sights when aiming, and a magazine-swap reload animation.
- Stealth: knife an unaware enemy for a takedown (+25); enemies who find a body raise the alarm; finish a mission undetected for the Ghost bonus (+250).
- Night vision on night missions (pause menu, or N on a keyboard). Riot shield in the Armory (cuts frontal damage by 90%). Drones from Infinity floor 6.
- Settings: gyro aim (Off / On / Inverted), aim-down-sights look speed, look acceleration, save backup (export / import file / paste code).
- Awards tab has a Career section: time played, favourite gun, longest streak, takedowns, per-gun accuracy.

## v7 — Controller, squad, missions, progression
- PS5 / Xbox / MFi controller: plug in or pair over Bluetooth and it just works. Sticks move and look, R2 fire, L2 aim, ✕ breach, □ reload, △ swap, ○ crouch / slide, L1 flash, R1 frag, R3 knife, L3 sprint, D-pad medkit / streak / night vision / order teammate, Options pause. Menus work with the D-pad and ✕ / ○. Vibration on shots, hits and blasts.
- Movement: sprint (push the stick all the way, Shift or L3), crouch (C, ○ or swipe down on the look side), slide (crouch while sprinting), lean out automatically when aiming beside a corner. Breach slow-motion, sprint bob, strafe tilt and explosion blur. Screen-edge pulse where the phone can't vibrate.
- AI teammate "Bravo": follows you, stacks up at doors and goes in when you breach. Tap the minimap (or B / D-pad right) to send him somewhere or make him hold. Revive him by holding Breach. Can be turned off in Settings.
- New missions: Highway (convoy ambush), Compound (night rescue, carry the hostage out), Rooftop (hold until the helicopter), Overwatch (cover an agent with a sniper rifle).
- Stealth: patrol routes, security cameras, an alarm panel enemies run for, and a fuse box to cut the power (lights out, night vision on).
- Destruction: shoot through thin walls with LMGs, snipers or AP rounds; explosive barrels; breakable crates and furniture; shoot out cameras and the alarm.
- New enemies: attack dogs, flamethrowers (shoot the tank on their back) and sniper glint.
- Progression: levels 1–50 and 10 prestiges, 13 medals, calling cards, weekly challenges, login streak, 4 blueprints per gun, operator camo / headgear / gloves / gun charm. The Warlord boss on every 10th Infinity floor or wave.
- Incendiary grenade. Thicker smoke. Bodies slump against walls.
- Sound: rooms echo, sounds behind walls are muffled, music that builds when a fight starts, radio calls spoken aloud (Music and Radio voice switches in Settings).
- Best-kill replay on the results screen.
- Wet streets and puddles that reflect in the rain, sunlight shafts and dust through windows at dawn and dusk.
- New home-screen icon and launch screens.
- Fix: a mission ending could break the window list (a crash if a grenade went off afterwards).

## v7.1 — Look up and down
- First person now looks up and down: drag the right side (or the FIRE button) vertically, the controller's right stick, mouse, or tilt the phone with gyro aim on.
- Where you aim vertically matters: aim at the head for headshots, shots over someone's head or into the floor miss, high shots clear low cover, grenades fly further when you aim up. Aim assist pulls toward the body; smart fire waits until you're on them.
- Recoil kicks the view up briefly and settles back.
- Crouch is now a double-tap on the right side (swipe down still works if Look up and down is off).
- Settings: Look up and down — Off / On / Inverted.
