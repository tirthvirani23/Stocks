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
