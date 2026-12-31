# Elements of Conflict Zwei for Foundry VTT

A Foundry VTT v14 game system for *Elements of Conflict Zwei*, starting from the Shinobi Playtest v1.0 rules.

- System by: Nexus Flameheart of Nexus of Fantasy
- Built off of Zweihander: Grim and Perilous RPG published by Grim and Perilous Studios, LLC
- Foundry development by: Geek IO Dev Team
- [Official Elements of Conflict Discord](https://discord.gg/NfCKFqufM)
- [Geek IO Discord](https://geek-io.net/discord)
- Icons: [RPG-Awesome](https://github.com/nagoshiashumari/Rpg-Awesome) by Daniela Howe and Ivan Montiel (BSD 2-Clause Simplified; font/CSS notices included), and [Game-icons.net](https://game-icons.net) by Lorc and Delapouite (CC-BY-3.0). [Credits and bundled licenses](ICON-CREDITS.md).
- Fonts: [Ninja Naruto](https://www.dafont.com/ninja-naruto.font) by sk89q (The Risen Realm and Keiichi Anime Forever) for names and roll results, shipped unmodified and free of charge under [its own license](licenses/Ninja-Naruto-readme.txt); it is an unofficial fan typeface and its readme credits the original lettering to Kishimoto Masashi, Shueisha and TV Tokyo. Kanji seal outlines from [Yuji Boku](https://github.com/Kinutafontfactory/Yuji) by Kinuta Font Factory under the [SIL Open Font License 1.1](licenses/OFL-Yuji-Boku.txt). Labels and text in [Alegreya Sans](https://github.com/huertatipografica/Alegreya-Sans) by Juan Pablo del Peral of Huerta Tipográfica under the [SIL Open Font License 1.1](licenses/OFL-Alegreya-Sans.txt).

All my work is always free, but a little bit of help is always appreciated!  
<a href="https://patreon.com/geekioshow"><img src="assets/Patreon-Logo.png" alt="All my work is always free, but a little bit of help is always appreciated" width="240"></a>

# v 0.4.0

**The overhaul is finished.** Every sheet, window and chat card has been redrawn from the pages of the book: ink torn across washed parchment, sealed in gold. If you are updating from 0.3.32, this is everything that is new.

- **Character and NPC sheets:** Chakra is a ring of gold orbs around your portrait. Damage, Peril, Action Points and Plot Armor stay in view on every page, and Skills sit under their attribute. Star a Technique, item, Talent or Trait to keep it on the main page.
- **Item sheets:** every item opens on what it does, with the rules under it. The fields for changing it have their own page.
- **Charactermancer:** your sheet takes shape beside the steps as you choose, and the review takes you straight to whatever is missing.
- **Rolls and chat:** your chance to succeed comes first, and the result is a stroke of ink you can read at a glance.
- **Spending XP, the Compendium Browser, the coins and the importer** all match.
- **Light and dark:** everything follows Foundry's own setting. This replaces the "Character sheet theme" setting.
- **Quicker:** windows redraw only what changed, so they keep your place and no longer lose clicks.
- **Tooltips:** almost everything you can click or fill in explains itself.
- **Fixed since 0.3.32:** the Initiative button did nothing for some NPCs, sheets ignored your Chakra Nature, and a GM's note on a Charactermancer character never reached the player.
- **New for NPCs:** Ambush Tactics rolls 2d10 + Initiative.
- **Much smaller download:** leftover Zweihander token art, backdrops and sounds are gone. The system never used them. If you picked one of those pictures for a token or an item yourself, choose a new one.

Your worlds and characters carry over as they are. The Argon Combat HUD module does not need an update.

# v 0.3.38

**Every window and chat card now has the new look.** The last ones changed over: spending XP, the Compendium Browser, Fortune and Misfortune, the importer, the roll and Technique windows, the small questions, the rules tooltips, and everything the system posts to chat.

- **Chat cards:** the result is a stroke of ink, black and gold for a success and red for a failure, so you can read it at a glance. Cards already in your chat change too.
- **Rolling:** your chance to succeed is the first thing you see, and it follows your choices. Talents, Traits and Active Effects are folded away until you want them.
- **Spend XP:** what you have left stays in view. Advances are grouped by Skill Ranks, Bonus Advances and Talents, and each button says why you can or cannot buy it.
- **Compendium Browser:** every filter has a label, and Techniques show their Chakra Nature by color.
- **Fortune and Misfortune:** the two sides now lie on paper and on ink, with the number of coins large on each.
- **Tooltips:** the buttons on chat cards now explain what they do.
- **Fixed:** searching for a Technique to learn no longer moves your cursor to the end of the box while you type.

The rules, prices and saved characters have not changed.

# v 0.3.37

The Charactermancer has the new look, and shows your character taking shape as you build it.

- The left side is the start of your real character sheet: name, Profession, Heritage, Chakra Nature, attributes and a ring of Chakra orbs, all filling in as you choose.
- The eleven steps run down the right, with a gold mark on each finished one. The Next button names the step it leads to.
- Professions and Heritages are lists you can browse. Every Heritage shows the Bonuses it raises and lowers before you pick it, and its Boons and Banes at every Tier once you do.
- Chakra Natures are picked by their seal. The window takes the colour of your Nature.
- The attribute step shows the final number and Bonus beside each roll you place.
- The review lists what is still missing. Press a line to go straight to that step.
- XP left is always in view at the top.
- Fixed: the GM's note to the player was lost when a character was saved or sent back. Players now see it.
- It follows Foundry's light and dark setting. Saved characters from earlier versions open as before.

# v 0.3.36

New item sheets, for every kind of item, to match the character sheet.

- An item now opens on what it does. Chakra, AP, range, damage, price and the like sit in a line at the top, with the rules under it. The fields for changing it are on their own Details page. An item with nothing written yet opens on Details.
- Techniques wear the seal and colour of their Chakra Nature. Critical and Sublime results are shown under the rules.
- Weapon and armor Qualities are explained on the page, not just named. Quantity, Equipped and Carried are right there too.
- Heritages list their Boons and Banes by Tier, and show which ones your character has not reached yet.
- Professions have a page for their 20 advances, with a bar that fills as you tick them, and a page for starting equipment.
- To change a description, press the quill beside it. What you are writing is no longer lost if something else about the item changes.
- Every field explains itself when you hover over it.
- Item sheets follow Foundry's light and dark setting, and people who can only look can turn the pages.

# v 0.3.35

- Fixed: the Initiative button did nothing on an NPC opened from the Actors tab when that NPC's token was in the encounter. It now rolls for every token of that NPC in the encounter. Opening a single token's sheet rolls for that token only.
- The result also appears at the top of the screen, so you can see it when the chat is closed.
- NPCs with the Ambush Tactics trait now roll 2d10 + Initiative instead of 1d10, from the sheet and from the Combat Tracker.

# v 0.3.34

A completely new character sheet, for shinobi and NPCs. It is drawn from the pages of the book: ink torn across washed parchment, sealed in gold.

- Your portrait sits inside a ring of gold orbs, one for each point of Chakra. Damage, Peril, Action Points and Plot Armor stay in view beside it on every page.
- Skills are grouped under their attribute. Click a name to roll it, or click the dots to set its Ranks.
- Favorites: press the star beside a Technique, item, Talent or Trait to keep it on the main page, next to your ready weapons.
- The tabs are now symbols down the right side. Hover over one to see its name.
- Chakra Nature has its own line under your name, with a seal for each Nature you have, or an empty frame while it is undiscovered.
- Fixed: the sheet never picked up your character's Chakra Nature, so the seal and colours always showed the default. They now follow it.
- Ready weapons lists the weapons you have equipped. Equip them on the Gear page. NPCs still list every weapon.
- The sheet follows Foundry's own light and dark setting, which replaces the "Character sheet theme" setting and its Scroll and Night sheets. Light looks like the book's pages, dark like its cover.
- Blood and the draining colour of Peril are still there, but blood now soaks the paper behind the words, so you can always read your numbers.
- Changing one thing redraws only the part it affects. Someone who can only look at a sheet can now turn its pages.
- Items, the Charactermancer and the other windows get the same look in the next updates.

# v 0.3.33

This is the first step of a system overhaul. It makes the windows quicker and easier to understand. A new look for the sheets comes next.

- The Charactermancer now redraws only the part that changed. Searching and filtering no longer redraw the whole window, your place in the list is kept, and each step opens at its top. The equipment shop writes out "Brawn Bonus" in damage instead of a code.
- Fixed lost clicks in the Charactermancer: changing a field and going straight to a button, such as typing a name and pressing Next, could swallow the click.
- The Charactermancer reads its compendiums all at once and remembers them, so opening it again is quicker.
- The Compendium Browser keeps the search box still while you type, lists results sooner, and has a "Show more" button instead of stopping at 100 matches. Its Add buttons now line up. Pressing Add twice no longer adds the Item twice.
- Added tooltips to the Charactermancer, Creation & Advancement, Compendium Browser, importer, Fortune & Misfortune, roll window, and chat cards.
- The remaining Font Awesome icons and Foundry's default effect icon are replaced with RPG-Awesome and Game-icons.net icons.

# v 0.3.32

- Dodge and Parry on the character and NPC sheets now cost 1 AP in combat. The roll window has an AP cost box for Talents and Techniques that make them cheaper or free, such as Cat-like Reflexes.
- Active Effects can change the cost permanently with the new "Dodge AP Cost" and "Parry AP Cost" keys.

# v 0.3.31

- Every Action in Combat from the playtest book (Attack, Movement, Reaction, Special, and Stunt) is now built into the system with its AP cost, Skill Tests, and rules text. Using one spends AP during combat and posts a chat card. The Argon Combat HUD companion module lists them; they are available to other add-ons too.

# v 0.3.30

- Fixed the system failing to load since 0.3.28 (blank character sheets, no Charactermancer button). The cause was a mistake in the new add-on API's Skill list.

# v 0.3.29

- The add-on API moved to `game.eoc`.

# v 0.3.28

- Add-on modules can now reach the system's rolls and actions through an add-on API (`game.eoc` from 0.3.29). This is what the new Argon Combat HUD companion module (`enhancedcombathud-elementsofconflictfoundry`) uses, so attacks, Techniques, and tests from the HUD spend AP and Chakra exactly as the sheet does.

# v 0.3.27

- Shinobi Scroll headings, tabs, and numbers now use the Ninja Naruto brush typeface by sk89q in place of Reggae One. Credit and license are listed above and in `licenses/Ninja-Naruto-readme.txt`.
- Character and NPC sheets lose colour step by step as the Peril track worsens, down to almost grey at Incapacitated. Blood from the Damage track keeps its colour. Each user can turn this off with "Peril drains sheet colour".

# v 0.3.26

- New Shinobi Scroll theme for character and NPC sheets: a parchment background, ink-brushed rules, manga-style headings, stamped action buttons, and a hanko seal on the portrait carved with the kanji of the character's Chakra Nature.
- The original dark sheet is kept as the Night theme. Each user picks one under Configure Settings, "Character sheet theme".
- Bloodied sheets, Chakra Nature colours, tooltips, and every sheet control work the same in both themes.

# v 0.3.25

- In the Charactermancer, a Skill Rank in a Skill your Profession does not list can be bought for 200 General XP, twice the usual cost, once per Skill.

# v 0.3.24

- Uzumaki characters now calculate their Chakra Pool with their Genin Boon, Tier × (Brawn Bonus + Willpower Bonus) + Intelligence Bonus, on the character sheet and in the Charactermancer.
- Techniques you have chosen in the Charactermancer move to the top of the Technique list.

# v 0.3.23

- The Charactermancer's Starting Equipment step now has a shop: buy Items with your Profession's starting ryo, with a search bar, Type, Category, and Quality dropdowns, sorting, and an "only what I can afford" filter.
- Items named in the starting kit are linked, show their tooltips, and are added to Inventory on export along with purchases; unspent ryo becomes the character's Currency.
- Kit entries that are a choice (such as "1 weapon with the Finesse Quality") can be taken from the shop list at no cost.
- Appearance details can be written in instead of chosen from the tables.
- A world copy of a compendium Heritage keeps its compendium heading in the Heritage list.

# v 0.3.22

- Character sheets and the Charactermancer lean toward the colour of the character's Chakra Nature once one is set.
- The Heritage list is grouped under headings: Cursed Blood Heritages and Konoha Heritages, with the core Heritages first.
- Draft Heritages are hidden from character creation until they are finished in the Heritage document.
- The Charactermancer lists compendium content only; a world Item appears when it replaces a compendium Item of the same name or is dragged in.

# v 0.3.21

- Recoloured the character sheet, NPC sheet, and Charactermancer: each Primary Attribute, Chakra Nature, and Technique Rank now has its own colour, with clearer cards, tabs, and trackers.
- Item row buttons are now one aligned group of equal height, with Attack, Damage, Use, and Equip distinguished by colour.
- Character and NPC sheets grow bloodier as the Damage track worsens; each user can turn this off in the system settings.
- Added tooltips for Skills (with their descriptions and chance breakdown), Primary Attributes, thresholds, trackers, derived statistics, and every Item type, including what each weapon Quality does.
- Tier is now a Genin / Chunin / Jonin dropdown.
- The Charactermancer's Technique list gains Chakra Nature, Rank, and Type dropdown filters alongside the search bar, plus step progress marks and an XP bar.

# v 0.3.20

- Added the Charactermancer to the Actors tab: a step-by-step character builder following the Playtest's creation rules, with a live attribute, Bonus, and XP summary.
- Charactermancer characters save to a chat card on request; the player who saved it and any GM can reopen it, and the GM can review it, send it back with a note, or export it to the Actors tab.
- Heritages that grant a Chakra Nature Affinity now set that Nature without a roll and halve its Technique learning costs; Heritages barred from a Nature cannot learn its Techniques.
- Child of the Pure Lands Bonus choices are made inside the Charactermancer.
- Updated the Aburame Heritage's Boons and Banes to the current Heritage Expansion text.
- Added the EoC · NPCs compendium with the Bear, Genin (Rime), and Inuzuka Ninken, and the EoC · Heritage Traits compendium with Activate Doujutsu and Eyes of the Ceaseless Void.
- Dropping a Technique onto a character sheet now learns it and deducts its XP cost; Professions, Heritages, and Techniques can also be dropped onto the Charactermancer.

# v 0.3.19

- Fixed player-side Fortune spending, rerolls, chat damage application, and clone requests by enabling the system socket.
- Draft Techniques no longer appear in or can be learned through Character Creation & Advancement.
- Added B, A, and S rank Technique learning prices of 400, 500, and 600 XP; matching Chakra Nature still halves the cost.
- Unspent starting XP can now be banked when finishing character creation.

# v 0.3.18

- Added Conditional Bonus fields to Talents, Techniques, and Heritages, with named targets, positive/negative values, and toggles.
- Connected item bonuses to character and roll-dialog controls; only the selected Heritage contributes its bonuses.

# v 0.3.17

- Added optional Automated Animations support for weapon attacks and Technique uses, with target and hit/miss data.
- Prevented duplicate animations on damage cards and Fortune/Misfortune rerolls.

# v 0.3.16

- Added folder depth and parent paths to the Importer destination picker.
- Added named conditional bonuses with sheet and roll-dialog toggles, independent of passive Active Effects.
- Removed duplicated Technique metadata from new imports and compendium descriptions.
- Added Character Creation & Advancement with book tables, attribute assignment, Profession purchases, Nature learning discounts, restricted Technique-only XP, an XP ledger, and affordable Technique selection.

# v 0.3.15

- Added GitHub Release installation/update URLs and a portable export package.
- Fixed Fortune damage maximization failing with “roll._evaluateTotal is not a function.”
- Limited compendium filter controls and options to the selected Item type.
- Added Heritage importing with signed bonuses and tiered Boons/Banes in Fields and Paste Text modes.
- Combined all 157 book and expansion Techniques into one Techniques compendium.
- Retired Jutsu, Ritual, Spell, Taint, and Unique Advance Item types; existing records migrate to Technique, Condition, or Talent while retaining their content.

# v 0.3.14

- Moved Damage and Peril trackers directly below their thresholds.
- Fixed template placement targeting for Foundry v14.
- Added Item template controls, Inventory targeting buttons, and automatic Spread weapon templates.
- Added compendium filters for Technique Type, Rank, Nature, Melee/Ranged weapons, and tags/qualities.
- Added clone location selection and independently damageable clone tokens, with optional Sequencer/JB2A appearance effects.

# v 0.3.13

- Added canvas area selectors for Burst, Blast, Explosion, Ray, and Cone Techniques, with automatic targeting and editable dimensions.
- Added a Fortune action to maximize the final active damage die and update the roll total.
- Added chat damage application to targeted characters, with condition-track previews and protection against duplicate applications.

# v 0.3.12

- Added Profession importer fields for 10 Skill Ranks, 7 Bonus Advances, and 3 Talents, with matching Paste Text support.
- Added NPC Traits beside attacks in combat, with activation controls and rules tooltips.
- Fixed Combat Encounter initiative rolls and added clearly labelled Roll Initiative buttons to PC and NPC sheets.
- Sheet initiative rolls now update the active encounter.

# v 0.3.11

- Added NPC and Item importers to their sidebar directories, with Fields and Paste Text tabs, previews, and destination folders.
- Added support for the NPC Guide's attribute/secondary tables, Skill Ranks, Attacks, Techniques, and Traits.
- Linked imported NPC Techniques to matching EoC content; unresolved Techniques remain drafts with warnings.
- Preserved printed NPC bonuses, defenses, attack chances, Size, and Threat Rating.
- Added Antagonist Trait Action Point Cost, Misfortune Cost, and Combat / Non-Combat / Special action types.
- Antagonist Trait activation now spends its configured AP during combat and refunds costs if activation fails.

# v 0.3.10

- Added Critical Success, Critical Failure, Sublime Success, and Sublime Failure fields to all Techniques, with matching outcome rules on roll cards.
- Re-imported all 123 book Techniques and 34 expansion Techniques; source Supreme outcomes populate Sublime fields.
- Added editable custom and dropped starting equipment to Professions, automatically granted to Inventory when the Profession is added.
- NPC attribute right-clicks now cycle preset values; Shift-right-click cycles backwards.
- Fixed Technique use outside combat: Chakra is spent, while AP is required and spent only during combat.
- Allowed further Fortune/Misfortune rerolls of each new non-Critical/non-Supreme result.

# v 0.3.9

- Replaced duplicate Heritage actions with one active-Heritage control and added explicit Item Edit buttons.
- Automated Child of the Pure Lands' Genin bonus for skills with no learned ranks.
- Fixed Fortune/Misfortune reroll buttons and added chat pool controls and damage rolls for successful attacks.
- Unified Technique Use into cost confirmation, a test when applicable, and a rules card; weapon attacks now spend 1 AP.
- Replaced duplicate rules tooltips with styled black tooltips and clearer Technique summaries.
- Preserved scroll positions while editing ranks, Item fields, and compendium browser results.
- Restricted Inventory and Identity creation menus to their respective Item types.
- Added existing Active Effect toggles to the roll dialog with live chance updates.

# v 0.3.8

- Added Talent and Technique rules tooltips.
- Matched PC Skills & Combat to the compact NPC layout with attack profiles and Techniques.
- Removed the lower Chakra Capacity panel; its bonus control is now in Identity.
- Added one coin-funded reroll for non-Critical/non-Supreme skill tests.
- Added a Zweihander-style roll dialog with live chance, difficulty, flip, visibility, and ability references.
- Added schema-backed Active Effect key dropdowns.

# v 0.3.7

- Imported all five book professions, their 15 Talents, and five Specialist Traits. Talents appear in Identity.
- Added a shared Fortune/Misfortune coin window with EoC transfers and GM session controls.
- Added a compact Antagonist/NPC sheet with attack profiles, Techniques, and right-click attribute/ability assignments.
- Enlarged Damage and Peril Threshold panels for all actors.

# v 0.3.6

- Added weapon quality tooltips on Item sheets, Inventory rows, and weapon roll cards using the EoC rules.
- Restyled skill, damage, and initiative results with Zweihander-style titles, modifier badges, colored outcomes, and expandable dice details.

# v 0.3.5

- Replaced sheet icons with RPG-Awesome and Game-icons.net artwork; bundled attribution and licenses.
- Added all 123 book Techniques in a separate compendium organized by Type, Element, and Rank.
- Added Technique type, rank, duration, action type, range, and optional area dropdowns, with automatic Chakra/AP spending on Use.
- Refreshed the separate Heritage Expansion compendium with all 21 named Heritages and their Genin, Chunin, and Jonin Boons and Banes.

# v 0.3.4

- Removed skill dice icons and centered uniformly sized test buttons.
- Renamed the Jutsu tab to Technique.
- Replaced Heritage modifier grids with attribute-bonus dropdown rows and signed values.
- Removed Choice instructions and the rating/skill modifier controls.
- Added editable, removable boons and banes with tier selections; existing Heritage bonuses and tier text migrate into the new lists.

# v 0.3.3

- Combined attributes, skill tests, Dodge/Parry, movement, initiative, Damage, and Peril on one Skills & Combat page.
- Added skill hover/focus highlighting for the associated attribute.
- Added a Jutsu tab and moved Skill Items out of Inventory.
- Added 34 named Jutsu and 21 Heritages from the EoC expansions, preserving unfinished entries as drafts.
- Added Jutsu fields and casting costs, plus Heritage bonus/rating/skill modifiers and Genin/Chunin/Jonin boons and banes.
- Added the EoC Compendium Browser to the Compendium sidebar, with draggable results.
- Organized EoC packs in folders by Item type and added icons for every Item type.

# v 0.3.2

- Removed all Zweihänder and Flames of Freedom compendiums; the packs folder and Rules Library now contain only EoC content.
- Updated compendium generation and packaging to keep releases limited to EoC packs.

# v 0.3.1

- Renamed Shonen Points to Plot Armor.
- Secondary attributes and Chakra maximum now calculate automatically.
- Added native Active Effects and equipment/active Trait effect controls.
- Added Player and Antagonist Traits, with optional Misfortune spending from the shared GM pool.
- Added profession completion tracking for 3 Talents, 10 Skill Advances, and 7 Bonus Advances.
- Added draggable Heritages alongside Professions and Talents, without inventory fields.
- Added the EoC Basic Trappings compendium with weapons, shields, armor, medicine, poisons, survival tools, and illumination.
- Fixed sheet window control icons.

# v 0.2.0

- Rebuilt the character sheet with a portrait header, attribute cards, and Skills, Combat, Inventory, Identity, and Notes tabs.
- Added all 33 EoC skills, editable ranks, and d100 tests with Peril, difficulty, critical/supreme results, and advantage/disadvantage.
- Added Damage and Peril tracks, attribute bonus adjustments, secondary statistics, and a calculated Chakra maximum button.
- Added a searchable Rules Library, owned-item creation/editing/removal, equipment controls, weapon attack/damage rolls, and configurable technique costs.
- Added the Zweihänder and Flames of Freedom baseline content libraries, equipment icons, bestiary, and reference tables, alongside a separate EoC Skills pack.
- Added formatted item descriptions and type-specific weapon, armor, and technique fields.
- New Shinobi start with two Shonen Points and linked tokens; existing character values are preserved.

# v 0.1.2

- Added the missing compatibility declaration for Foundry VTT 14.367 so the system is no longer classified as unavailable with unknown compatibility.

# v 0.1.1

- Corrected the compatibility range to include Foundry VTT 14.367.

# v 0.1.0

## The foundation

- Created a fresh system manifest, native JavaScript modules, validated data models, and ApplicationV2 Actor/Item sheets targeting Foundry v14.
- Added Shinobi and NPC records with seven primary attributes, identity, Nindo, notes, and manually tracked Chakra and Shonen Points.
- Added blank Gear, Weapon, Armor, Technique, Profession, and Trait records, with descriptions, source references, quantity, and a recorded equipped state.
- Established case-sensitive package checks, portable packaging, Ubuntu installation instructions, and an initial rules/roadmap guide.
- Reorganized this README around release history, following the 10,000 Swords system's structure.


