# Charactermancer

Open **Charactermancer** in the Actors directory. Any player can use it; no Actor is created while you work and nothing is saved automatically. Closing the window with unsaved changes asks for confirmation.

The steps follow the Playtest's creation chapter in order: Profession (PDF p.17), Primary Attributes and the Profession's +5 (p.19), Heritage (p.22), Appearance (p.23), Chakra Nature (p.29), Alignments and Nindo (p.30), Name and details, Starting Equipment (p.31), then spending the remaining 900 XP on Profession Advances and Techniques (p.18). Primary Attribute Bonuses, Secondary Attributes, Chakra, Plot Armor, and XP are shown in the side panel as you go. Every table can be rolled or chosen; rolls are posted to chat and listed in the roll history on the Review step.

**Save to Chat** stores the character in a chat card. The player who saved it and any GM can reopen it from that card and save again; the card updates in place. **Save & Submit for GM Review** is available once every rule is satisfied. A GM opening the card can edit it, **Send Back with Note**, or **Approve & Export to Actors**, which creates the Actor, gives ownership to the player who saved the card, applies every purchase through the XP ledger, and opens the sheet. Exported cards become read-only and gain an **Open sheet** button.

Heritage rules read from the Heritage's Genin Boons and Banes: "You gain the Chakra Nature Affinity for X" sets the character's Nature to X without a roll and halves the learning cost of X Techniques; "incapable of learning techniques of the X Chakra Nature" blocks those Techniques. Child of the Pure Lands asks for three +1 and three −1 Bonus choices in the Heritage step. Clan Hiden discounts (Akimichi, Nara, Yamanaka) and Senju's chosen-art discount are not automated.

Drag a Profession, Heritage, or Technique from a compendium or the Items tab onto the Charactermancer window to select or learn it; the usual limits and XP costs apply.

Starting equipment configured on the Profession Item is added to Inventory on export. Choices printed in the Profession's text are typed into the Starting Equipment step and recorded in the character's Notes. Unspent XP is banked.

# Advancement

Dropping a Technique onto a PC sheet opens a prompt showing its learning XP cost with any Chakra Nature or Heritage discount. **Learn** deducts the XP, records it in the ledger, and adds the Technique. A GM can instead add it without spending XP; so can the owner of a sheet that does not track XP. NPC sheets add dropped Techniques directly.

Press **Spend XP** on the Identity tab of an owned PC sheet to spend XP after creation. Existing characters retain their attributes, Items, and XP; the purchase tabs use their current totals.

The Tables & Identity tab supports the Playtest's Profession table (PDF p.17), seven rolls of 2d10+35 with unique assignments and the Profession's +5 adjustment (p.19), appearance tables (p.23), Chakra Nature (p.29), and War/Peace alignments (p.30). Each table can also be chosen manually. Results and drafts are saved on the Actor. The book prints overlapping alignment ranges at 96; the first printed matching row is used.

Initialization grants 1,000 XP, buys the Specialist Trait for 100 XP, and adds the Profession and selected Heritage. It also grants any equipment explicitly configured on the Profession Item. Starting-equipment choices printed in the Profession's description still need to be selected in Inventory. Heritage bonus choices are edited on the Heritage Item using the button in the Profession Advances tab.

Profession purchases cost 100 XP each. A Skill may advance once per Profession and cannot exceed three learned ranks. Bonus Advances increase the corresponding Primary Attribute Bonus, not the attribute percentage. Talent purchases add the linked Item. Profession slots are marked completed and purchases are recorded in the XP ledger.

Technique rank prices are E 100, D 200, C 300 (PDF pp.72–75), B 400, A 500, and S 600 XP. Matching Chakra Nature halves learning cost (p.29). An explicit **Learning XP cost** on an Item replaces its rank price. Draft Techniques cannot be learned until they are configured. Techniques already known and the Intelligence Bonus +3 limit are checked before purchase. The list defaults to affordable, learnable Techniques.

Undiscovered Nature adds 500 XP usable only for Techniques. The ledger tracks this restricted balance separately and spends it first on Techniques. Other advances can spend only General XP. Unspent starting XP is banked when creation is finished and can be spent later through the same tool, along with later XP awards. The GM can award XP from the ledger tab.

# Conditional bonuses

Add named situational modifiers under **Conditional Bonuses** on Skills & Combat. Choose all tests, an attribute's tests, one skill, a Primary Attribute Bonus, a secondary statistic, or flat damage, then enter a signed value and toggle it when the situation applies. The same toggles are available in the roll dialog and update its displayed chance. They persist until toggled off. Permanent passive modifiers remain Active Effects.

Use **Refresh Choices & XP** after adding catalogue Items or changing learning prices outside the tool.

Conditional percentages participate in the existing skill subtotal cap. NPC printed-chance overrides also receive applicable conditional percentages. No Active Effects are created or removed by conditional toggles.
