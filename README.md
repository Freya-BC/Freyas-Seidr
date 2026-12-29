# Seidr

![Seidr](assets/SEIDR-Logo-Transparent.png)

**Seidr** is a Bondage Club plugin for holds, undress, custom Activity Menu actions, chat slash commands, pose/face/Wiggle animations, Autoreaction scripts, room admin tools (including map versions), and related quality-of-life settings. Hold poses sync between Seidr peers; activity chat lines stay readable for everyone in the room, including clients without the mod.

| | |
|---|---|
| **Version** | 1.0.122 |
| **Author** | Freya |
| **Pages** | https://freya-bc.github.io/Freyas-Seidr/ |
| **FUSAM loader** | https://freya-bc.github.io/Freyas-Seidr/loader.js |

---

## Table of contents

1. [Install](#install)
2. [Getting started](#getting-started)
3. [Feature overview](#feature-overview)
4. [Holds](#holds)
5. [Undress](#undress)
6. [Custom Actions](#custom-actions)
7. [Animations](#animations)
8. [Reaction (Autoreaction)](#reaction-autoreaction)
9. [Chat Commands](#chat-commands)
10. [Fast Open](#fast-open)
11. [Fast Action Wheel](#fast-action-wheel)
12. [Room Manager](#room-manager)
13. [Settings](#settings)
14. [Echo coexistence](#echo-coexistence)
15. [Storage](#storage)
16. [Build (maintainers)](#build-maintainers)
17. [Detailed docs](#detailed-docs)

---

## Install

Use **one** of these after you are logged into Bondage Club:

| Method | How |
|--------|-----|
| **Bookmark (recommended)** | Copy the one-line `javascript:` URL from [`bookmark.js`](bookmark.js) into a browser bookmark. Click it in Club after login. Loads Pages: `seidr.js`. Click again after an update to reload. |
| **Tampermonkey** | Install [`seidr.user.js`](seidr.user.js), reload Club, log in. |
| **FUSAM** | Add [`loader.js`](loader.js) / see [`fusam-entry.json`](fusam-entry.json). Loads sibling `seidr.js` after login. |

Requires a ModSDK host such as **BCX** (hooks go through ModSDK; do not rely on raw Club wraps).

Open settings anytime with **`/seidr`** in chat, or **Preference → Extensions → Seidr**.

---

## Getting started

![Welcome and Tutorial](assets/docs/tutorial-welcome.png)

1. **Welcome** — The first time you enter a chat room with Seidr loaded, a sticky `[Seidr]` line appears in your **local** chat log (once per character). If Seidr loaded outside a room, the welcome waits until you enter one.
2. **Open Settings** — Type `/seidr` (or use Preference → Extensions → Seidr).
3. **Tutorial** — In Settings → **About**, click **Tutorial** for a guided tour of the tabs and chat autocomplete. You can run it again anytime (Skip / Esc to exit).

The in-app Tutorial is the fastest way to learn People, `/a` Actions, and Tab completion.

---

## Feature overview

| Area | What it does |
|------|----------------|
| **Welcome / Tutorial** | One-time chat welcome; About → Tutorial walks Settings + autocomplete |
| **Holds** | Pull / Cuddle (you hub) or Go Left/Right / Cuddle Into (they hub); Remove, Leave on Item Torso — shared poses for Seidr peers (45s reconnect grace; map rooms use seat tiles + 60s walk-back) |
| **Undress** | Clothing-zone activities; Echo layers / “undress all” when those groups exist |
| **Custom Actions** | Up to 50 user activities in the Club Activity Menu (chat, conditions, icons, export/import) |
| **Animations** | Pose / face / Wiggle-slot clips + Ear/Tail/Wing Wiggle sets; `/animation` / `/ani`; optional Fast Wiggle button |
| **Reaction** | Local Autoreaction scripts (Say / Animation / Wiggle / Commands Action) |
| **Chat Commands** | `/a` bindings, `/strip` / `/stripe`, `/poses` / `/p`, `/animation` / `/ani`, `/seidr`, `/roommanager` + Tab AC / Fast Select; Club `/beep` / `/whisper` Tab assist + beep Reply |
| **Fast Open** | Modifier-click a room or map character to open Activity View on a chosen Item\* slot |
| **Fast Action Wheel** | Open a customizable radial menu of activities for yourself or another character, including in map rooms |
| **Room Manager** | Admin panel: room defs, access lists, backgrounds, map series + versions |
| **Maps (Settings)** | Library of map versions; Default can sync; other versions stay local |
| **Drawing / Names / Map Cuddle** | Lineup pull/cuddle spacing (+ Advanced / Sync); nickname modes + Who; map-room Map Cuddle offsets (zoom-scaled) |
| **Chat font** | Optional system font + size for Club chat log / compose only |
| **Arousal bars** | Hide / relocate Club (and BCTweaks) arousal meters |
| **Storage** | Compressed synced data with usage breakdown |

---

## Holds

Open another character → **Item Torso** → **Activities**:

![Hold slots](assets/docs/holds-slots.png)

| Activity | Effect |
|----------|--------|
| **Pull Left** / **Pull Right** | Place them on **your** side (you are hub). One person per slot; a new pull into a filled slot releases the previous person. |
| **Cuddle** | Close hold in front of you. Does not clear left/right. |
| **Go Left** / **Go Right** | You move to **their** side (they are hub). |
| **Cuddle Into** | You cuddle into them (they are hub). Does not clear their left/right. |
| **Remove Left / Right / Cuddle** | Clear that person from your slot. |
| **Leave** | Step out of someone else’s hold. |
| **Position over the face** / **Get up from Face** | Head slot: cuddle-into face scene with Kneeling Spread, Hogtied Suspension lowered to the floor, and height align; the target opens her mouth with tongue out. Get up shows while you are cuddled into them and they are still Hogtied with Suspension; it removes the cuddle, resets height, and removes Suspension. |

- Gold **L / R / C** marks show who fills a slot; the shared button is outlined.
- Hands are **not** required for holds / remove / leave.
- **Both people need Seidr** for the shared pose. Without Seidr you still see chat lines and the normal lineup.
- Hitboxes and status stay on natural seats; only the drawn models use pull/cuddle offsets.
- **Void disconnect:** seats are kept ~**45 seconds** so a quick rejoin restores the pile. A normal room leave (or intentional Remove/Leave) clears immediately.
- **Map rooms:** seats are tiles next to the hub (left / right / cuddle-below). **Always** hides form/join off-seat; **Hybrid** keeps buttons visible and blocks on click with a local map-conditions message. Stepping one tile away keeps the hold for ~**60 seconds** (walk-back); two or more tiles clears. Pose offsets come from **Settings → Map Cuddle** (hub stays on its tile).

![Map cuddle / pull cluster](assets/docs/holds-map.png)

More detail: [`docs/HOLDS.md`](docs/HOLDS.md).

---

## Undress

Open the clothing zone for that slot (e.g. Item Torso for upper clothes, Item Boots for shoes). When the target wears that layer and you can change their clothes:

- An **Undress …** activity appears (label uses the worn item name).
- Hands are required.
- The target does **not** need Seidr. Chat is visible to the whole room.
- Echo extra layers appear only when those AssetGroups exist.
- When Echo adds a second layer for a family, **Undress all {family}** removes every layer in that family at once.

You can also undress from chat with `/strip` / `/stripe` (see Chat Commands).

More detail: [`docs/UNDRESS.md`](docs/UNDRESS.md).

---

## Custom Actions

Author under **Settings → Actions**. These appear in the **Club Activity Menu** (not a separate floating palette).

![Actions tab](assets/docs/settings-actions.png)

They are **different** from **Settings → Commands → Actions**, which are short names for `/a …` in chat.

- Up to **50** actions (`n/50` in the UI).
- **Other** / **Self** chat lines (max 500 characters) with Club token chips (`SourceCharacter`, `TargetCharacter`, `ActivityAsset`, …).
- Optional **items allowlist**, **conditions**, **arousal** template, **sound**, **pose**, **Play animation** (clip or Wiggle on you).
- **Icons**: Seidr SVG builtins or Club Activity icons.
- **Export / Import** clipboard envelopes (`SeidrAct1:` + LZ).

More detail (slots, conditions, icon picker, import/export screenshots): [`docs/ACTIONS.md`](docs/ACTIONS.md).

---

## Animations

Author under **Settings → Animations**. Clips and Wiggles play on **you** only.

![Animations tab](assets/docs/settings-animations.png)

- Up to **50 clips** and **50 Wiggle sets**, **20** steps per clip, **60 s** total wait.
- Clip steps: **Pose**, **Face**, or **Wiggle** (Ear / Tail / Wing together) + wait; optional Action text when the clip starts.
- **Wiggle** section: Ear / Tail / Wing asset swaps (mirrors or typed wing poses); usable from clips, Reactions, Actions, and Fast Wiggle.
- Play: `/animation <name>` or `/ani <name>` (Tab autocomplete). Optional **Fast Wiggle** floating button (Settings → General).

More detail: [`docs/ANIMATIONS.md`](docs/ANIMATIONS.md).

---

## Reaction (Autoreaction)

Author under **Settings → Reaction**. Scripts run on **your client only**.

- Up to **50** reactions, **5** steps each (Say / Animation / **Wiggle** / Commands Action).
- Triggers: activities you perform and/or performed on you (optional **Slot**), a Phrase **you** say, and/or **On orgasm**, **On deny**, and/or **On resist**.
- Broken steps toast locally; no Hidden sync of playback.

More detail: [`docs/REACTIONS.md`](docs/REACTIONS.md).

---

## Chat Commands

![Commands flow](assets/docs/commands-flow.png)

![Commands tab](assets/docs/settings-commands.png)

```
/a <member> <action>          # Settings → Commands bindings
/action <member> <action>
/stripe <member> <slot>       # undress one layer
/strip <member> <slot>        # layers + Undress all {family}
/poses <member> <pose>        # set Club pose
/p <member> <pose>
/animation <name>             # play your animation (self)
/ani <name>
/seidr                        # open Settings
/roommanager                  # open Room Manager
```

| Setup | What you do |
|-------|-------------|
| **People** | Alias → Member ID so you can type a short name instead of a number |
| **Commands → Actions** | Call name → slot + Club/Seidr/mod activity for `/a` |
| **Enable toggles** | Settings → General → Chat Commands — turn each slash tag on/off |
| **Fast Select** | Letter + Tab (e.g. `a` then Tab → `/action `) when enabled |
| **Club assists** | Tab AC for `/beep` (online friends) and `/whisper` (room); hover **Reply** on beep rows |

| | |
|---|---|
| **Member** | Member ID, Commands → People alias, or room Name/Nickname. Multi-word: `"Long Nick"`. |
| **`/a` action** | Call name from **Settings → Commands → Actions**. |
| **`/strip` slot** | Clothing group (`Shoes`, `Cloth`, …) or `all:Cloth` for a family bundle. |
| **Pose / animation** | Shared pose catalog (including Spread / Hogtied / Suspension) / your Animations list. Dialog **Positions** works on yourself and others; on others it is hidden unless Club Allow Item and Allow Actions pass. **Suspend** inverts the current pose. |

**Tab** opens Seidr autocomplete (W/S or arrows, E/Enter, Esc) for Seidr commands and Club `/beep` / `/whisper`. After `/poses`, Seidr posts a public Action line with unique Self/Other text.

More detail: [`docs/COMMANDS.md`](docs/COMMANDS.md).

---

## Fast Open

**Settings → General → Fast Open Actions** (on by default):

- Hold a modifier (**Shift** / Ctrl / Alt / Cmd) and click a character in the room or on the map.
- Opens Club Activity View on a preferred Item\* slot (default **ItemTorso**), then Activities mode.
- If Freyas Action Manager also uses Shift-click, FAM wins when both are loaded — change the modifier in Seidr if needed.

---

## Fast Action Wheel

Right-click a character to open a customizable wheel of activities. Select an action to run it, use the centre arrows to switch wheels, or select **Hold** for currently available Seidr hold actions. The wheel also works in map rooms.

![Fast Action Wheel](assets/docs/action-wheel.png)

Choose the opening gesture and transparency under **Settings → General → Action Wheel**. Use the pen beside the character name or **Open Wheel Designer** in Settings to arrange actions and icons.

See [Action Wheel documentation](docs/ACTION_WHEEL.md) for shortcuts, settings, and the full editor guide.

---

## Room Manager

For **room admins** (and on ChatAdmin create/edit):

![Room Manager](assets/docs/settings-room-manager.png)

| Entry | |
|-------|--|
| Chat room | Floating **⌂** (position from Settings; drag for this session). Hidden while Freyas Better Maps float chat is open (Manager is on that toolbar). |
| ChatAdmin | Seidr logo in the menubar, left of Export Room Code |
| Settings | **Open Room Manager** · **`/roommanager`** |

**Areas:**

1. **Room Definition** — name, description, size, language, block categories, game, visibility, access mode, map mode.
2. **Room Access** — named Admin / Whitelist / Ban lists.
3. **Backgrounds** — named URL library with preview thumbs (thumbs stay in browser localStorage only).
4. **Maps** — when MapMode ≠ Never: map **series** + **versions**. Only **Default** syncs to the server; other versions (e.g. Development) stay local.

**Settings → Maps** manages the same library with Remote ↔ Local for Default and JSON import/export (imports are always Local only).

![Maps tab](assets/docs/settings-maps.png)

More detail: [`docs/ROOM_MANAGER.md`](docs/ROOM_MANAGER.md).

---

## Settings

![Settings tabs](assets/docs/settings-tabs.png)

**`/seidr`** or **Preference → Extensions → Seidr**

Tabs: **General** | **Actions** | **Chat Commands** | **Animations** | **Reaction** | **Maps** | **About**

### General

![General tab](assets/docs/settings-general.png)

| Section | Options |
|---------|---------|
| **Fast Open Actions** | Enable, modifier, default Item\* slot |
| **Action Wheel** | Enable, opening gesture, session wheel memory, transparency, and Wheel Designer |
| **Room Manager** | Activate master switch, show quickmenu ⌂, set Launcher Position, open panel |
| **Cuddle** | Lineup and Map Cuddle offsets with separate save buttons. Lineup also includes Advanced Mode, Allow Sync, Names, and Who |
| **Chat Commands** | Per-slash enable toggles, Fast Select, last target, autocomplete, and Reply to Beep |
| **Arousal bars** | Mode: Club default / Always hide / Show on change (1s) / Bottom bar. Scope: Self / Seidr holds / Everyone |
| **Chat font** | Optional system font name + Club-base size for chat log / compose only |

### About

![About tab](assets/docs/settings-about.png)

Version, docs links, feature blurbs with **More**, the repeatable **Tutorial**, and **Storage** usage.

Per-section screenshots and full option tables: [`docs/SETTINGS.md`](docs/SETTINGS.md).

---

## Echo coexistence

- Echo cuddle / pull tokens hide Seidr hold activities while those tokens are present.
- If Echo takes you (or someone you hold), Seidr **yields**: that hold clears and peers snap back.
- Bed and other Echo poses are left alone. Drawing offsets are Echo-style pair spacing only.
- **Names → Who: Everyone** applies Hitbox / Hover / Hide to Echo pairs as well (local viewer only).

---

## Storage

Seidr data is synced to your account in a few compressed keys (only the part you changed is uploaded, shortly after you change it):

`Player.ExtensionSettings.SeidrRoomManager` (rooms, access, backgrounds, maps), `SeidrSettings`, `SeidrActions`, `SeidrCommands`, `SeidrAnimations`, `SeidrReactions`

| Soft limits | |
|-------------|--|
| Total | ~180 KB (per stored value) |
| Maps share | at most **75%** of that budget (remote Default maps) |
| Named map series | soft-capped in UI; versions split remote Default vs local |
| Custom Activity Menu actions | ≤ 50 |
| Animations | ≤ 50 |
| Chat command people / actions | ≤ 50 each |

Background **preview thumbnails**, **local-only map versions** and the Room Manager **panel position/size** use browser localStorage (not synced).

Room Manager footer and **Settings → About → Storage** show usage. Saving when full is refused with an error; delete or shrink data, then try again.

---

## Build (maintainers)

```bash
npm install
npm run build    # typecheck + esbuild + install artifacts
```

Requires Node 18+. Source is TypeScript under `src/` with `bc-stubs`. Public Releases are published to this repo’s GitHub Pages (`seidr.js` / `loader.js`).

---

## Detailed docs

| Doc | Topic |
|-----|--------|
| [`docs/HOLDS.md`](docs/HOLDS.md) | Pull / cuddle / remove / leave, badges, reconnect grace |
| [`docs/UNDRESS.md`](docs/UNDRESS.md) | Clothing undress + Echo layers |
| [`docs/ACTIONS.md`](docs/ACTIONS.md) | Custom Activity Menu actions |
| [`docs/ANIMATIONS.md`](docs/ANIMATIONS.md) | Pose / face / Wiggle-slot clips, Wiggle sets, Fast Wiggle |
| [`docs/REACTIONS.md`](docs/REACTIONS.md) | Autoreaction scripts (Say / Animation / Wiggle / Action) |
| [`docs/COMMANDS.md`](docs/COMMANDS.md) | Slash commands, People, Tab autocomplete, Fast Select |
| [`docs/ACTION_WHEEL.md`](docs/ACTION_WHEEL.md) | Action Wheel, Hold menu, shortcuts, and Wheel Designer |
| [`docs/ROOM_MANAGER.md`](docs/ROOM_MANAGER.md) | Admin room / access / backgrounds / maps |
| [`docs/SETTINGS.md`](docs/SETTINGS.md) | Preference panel reference, Tutorial |

---

Not Freyas Seidr (the older Preference hub) and not Freyas Action Manager — Seidr is its own plugin. Load alongside BCX; manage overlapping Shift-click / map tools yourself if you also run FAM or Freyas Better Maps.
