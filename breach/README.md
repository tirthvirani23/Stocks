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
