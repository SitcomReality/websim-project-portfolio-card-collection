# Portfolio Battleground - Mechanics Implementation Plan

This document outlines the incremental steps to implement the defined mechanics and game loop for the Portfolio Battleground feature.

## Phase 1: Core Stat/Cost Refactor & Visual Update

**Goal:** Calculate card stats (Attack, Health, Cost) based on project category and tags, and display them correctly on the card visuals.

1.  **Calculate Stats/Cost in GameCard:**
    *   **File:** `js/game/GameCard.js`
    *   **Action:** Modify the constructor.
        *   Remove hardcoded `cost`, `power`, `health` assignments from `project.gameAttributes`.
        *   Implement logic to set `basePower` and `baseHealth` based on `project.category`:
            *   Games: 1/1
            *   Tools: 2/1
            *   Motley: 1/2
            *   Informational: 2/2
            *   Default (if no category): 1/1
        *   Implement logic to calculate `cost`:
            *   `defaultCost = 2`
            *   `tagCost = project.tags ? project.tags.length : 0`
            *   `this.cost = defaultCost + tagCost`
        *   Initialize `this.power = this.basePower` and `this.health = this.baseHealth`. Keep `this.maxHealth = this.baseHealth`.
    *   **File:** `js/config/constants.js`
    *   **Action:** Update `SAMPLE_PROJECTS`. Remove the `cost`, `power`, `health` fields from `gameAttributes`. Keep `ability` descriptions for reference. Ensure sample projects have `category` and `tags` assigned for testing.

2.  **Add Stat/Cost Display Elements:**
    *   **File:** `index.html`
    *   **Action:** Modify the `#card-template`.
        *   Inside `.card-back`, add elements for Attack, Health, and Cost. Example structure:
            ```html
             <div class="card-back">
                 <div class="card-game-stats">
                     <div class="card-stat card-game-power"></div> 
                     <div class="card-stat card-game-health"></div> 
                 </div>
                 <div class="card-ability"></div>
                 <div class="card-game-cost-container">
                    <div class="card-stat card-game-cost"></div> 
                 </div>
             </div>
            ```
        *   *(Self-correction: Original prompt placed cost between category/button on front. Moving to back for gameplay clarity, consistent with ATK/HP)*

3.  **Style Stat/Cost Elements:**
    *   **File:** `css/components/card.css`
    *   **Action:** Add CSS rules to style and position `.card-game-stats`, `.card-game-power`, `.card-game-health`, `.card-game-cost-container`, and `.card-game-cost`.
        *   Use absolute positioning relative to `.card-back`.
        *   Position Power top-left, Health top-right.
        *   Position Cost bottom-center.
        *   Ensure these elements look distinct (e.g., different background colors or icons if desired later). Reuse `.card-stat` base styles if applicable but override positioning/specifics.

4.  **Populate Stats/Cost on Card:**
    *   **File:** `js/components/Card.js`
    *   **Action:** Modify `createCardElement`.
        *   Inside the `if (this.project.gameAttributes)` block (or adjust condition if `gameAttributes` only holds `ability` now), find the new stat/cost elements.
        *   Populate their `textContent` using the calculated `cost`, `power`, and `health` from the associated `GameCard` instance (this might require passing the `GameCard` instance or its relevant stats to the `Card` constructor when creating gameplay cards). *Correction: `Gameplay.js` creates `Card` instances using project data. It should instead use the `GameCard` instance from the engine to access the calculated/current stats.*
    *   **File:** `js/components/Gameplay.js`
    *   **Action:** Modify `updateUI`. When creating card elements for the board and hand, ensure you are passing the current `gameCard.power`, `gameCard.health`, and `gameCard.cost` to the card rendering logic or accessing them directly to populate the elements.

## Phase 2: Implement Tag Abilities & Status Effects

**Goal:** Implement the logic for each tag's special ability and necessary status effects (Shield, Stealth).

1.  **Create Ability Logic Module:**
    *   **File:** `js/game/mechanics/abilities.js` (Create or refactor `effects.js`)
    *   **Action:** Define functions for applying effects.
        *   `applyOnPlayEffect(card, gameEngine)`: Checks `card.project.tags` and triggers relevant effects (WIP, Recommended, Updated).
            *   WIP: Select random other friendly card on board, call its `buff(1, 1)` method.
            *   Recommended: Iterate friendly board cards (excluding self), call their `buff(1, 0)` method.
            *   Updated: Iterate friendly board cards (excluding self), call their `buff(0, 1)` method.
        *   `applyOnDeathEffect(card, gameEngine)`: Checks for 'Test' tag. If present, select a random enemy card and deal damage (`targetCard.takeDamage(card.power)`). Requires access to the opponent's board.
        *   `applyAuraEffect(card, gameEngine)`: Checks for 'Popular' tag. Calculate bonus based on other 'Popular' cards on the friendly board. This needs to be re-calculated whenever the board state changes. Might be better handled within `GameCard` or `GameEngine`.
    *   **File:** `js/game/GameCard.js`
    *   **Action:** Add properties and methods for status effects.
        *   Add `hasShield: boolean = false`, `isStealthed: boolean = false`.
        *   Modify `takeDamage(amount)`: If `hasShield` is true, set `hasShield = false` and return 0 damage taken. Otherwise, proceed with damage calculation.
        *   Modify `attack()`: Set `isStealthed = false` if it was true.
        *   Add `applyBuffs()` method: Re-calculate stats based on auras like 'Popular'.
    *   **File:** `js/game/GameEngine.js`
    *   **Action:** Integrate ability triggers.
        *   In `playCard()`:
            *   Check for 'Complete' tag, set `playedCard.hasShield = true`.
            *   Check for 'Abandonware' tag, set `playedCard.isStealthed = true`.
            *   Call `applyOnPlayEffect(playedCard, this)`.
            *   Update auras/buffs for all cards on the board.
        *   Need a mechanism to handle death triggers (e.g., in the combat logic after a card's health drops <= 0).

## Phase 3: Implement Player Turn & Resource Management

**Goal:** Set up the player's starting resources (Patience) and the turn-based increment.

1.  **Adjust Starting Patience:**
    *   **File:** `js/game/engine.js`
    *   **Action:** Modify `startGame()` or constructor.
        *   Set `this.patience = 3;`
        *   Set `this.maxPatience = 3;`

2.  **Implement Patience Gain:**
    *   **File:** `js/game/engine.js`
    *   **Action:** Modify `endTurn()` (or create a new `startTurn()` method called by `endTurn`).
        *   Increment `this.maxPatience = Math.min(this.maxPatience + 1, 10);`
        *   Refill `this.patience = this.maxPatience;`
        *   *(Note: Ensure this happens at the *start* of the player's turn, likely *after* combat resolves).*

3.  **Update UI:**
    *   **File:** `js/components/Gameplay.js`
    *   **Action:** Ensure `updateUI()` correctly reflects the starting (3) and incrementing Patience values. (Already done, just verify).

## Phase 4: Develop Combat Logic

**Goal:** Implement the core combat sequence, including attack turns, damage calculation, and direct attacks.

1.  **Create Combat Module:**
    *   **File:** `js/game/mechanics/combat.js` (Create)
    *   **Action:** Define the main combat orchestration function.
        *   `async function resolveCombat(playerBoard, opponentBoard, gameEngine)`: This will be the main entry point called by `GameEngine`.

2.  **Implement Attacker Determination:**
    *   **File:** `js/game/mechanics/combat.js`
    *   **Action:** Inside `resolveCombat`:
        *   Compare `playerBoard.length` and `opponentBoard.length`.
        *   Determine `firstAttackerSide` ('player' or 'opponent') based on who has more cards, or randomly if equal.

3.  **Implement Attack Turn Loop:**
    *   **File:** `js/game/mechanics/combat.js`
    *   **Action:** Inside `resolveCombat`:
        *   Use a `while` loop that continues as long as both `playerBoard` and `opponentBoard` have cards.
        *   Inside the loop, determine the `currentAttackerSide` based on `firstAttackerSide` and turn alternation.
        *   Select a random attacker card from the `currentAttackerSide`'s board (ensure it's not stealthed if attacking).
        *   Select a random target card from the opposing side's board (ensure it's not stealthed).
        *   Call `performAttack(attackerCard, targetCard, gameEngine)`. This function needs to be defined.
        *   Wait for the attack animation (details in Phase 6).
        *   Check for destroyed cards on both sides, remove them from their respective boards, and trigger `applyOnDeathEffect`. Update auras/buffs.
        *   Switch `currentAttackerSide` for the next iteration.

4.  **Implement Attack Execution:**
    *   **File:** `js/game/mechanics/combat.js`
    *   **Action:** Define `performAttack(attackerCard, targetCard, gameEngine)`.
        *   Get `attackerPower = attackerCard.power`, `targetPower = targetCard.power`.
        *   Call `targetCard.takeDamage(attackerPower)`.
        *   Call `attackerCard.takeDamage(targetPower)`.
        *   Call `attackerCard.attack()` to potentially break stealth.

5.  **Implement Direct Attack Phase:**
    *   **File:** `js/game/mechanics/combat.js`
    *   **Action:** After the main combat loop finishes:
        *   Check if `playerBoard` is empty and `opponentBoard` is not. If so, iterate `opponentBoard`, sum their `power`, and call `gameEngine.takeDamage(totalOpponentPower)`.
        *   Check if `opponentBoard` is empty and `playerBoard` is not. If so, iterate `playerBoard`, sum their `power`, and call `gameEngine.addScore(totalPlayerPower)`.

6.  **Integrate Combat into Game Loop:**
    *   **File:** `js/game/GameEngine.js`
    *   **Action:**
        *   Add `opponentBoard = []` and `opponentHand = []` properties. Add `score = 0`.
        *   Add `addScore(amount)` method: `this.score += amount;`.
        *   Modify `endTurn()`:
            *   Player actions happen first.
            *   Call `await resolveCombat(this.board, this.opponentBoard, this)`. *(Requires endTurn to be async)*.
            *   Check `if (this.sanity <= 0) { this.handleGameOver(); return; }`.
            *   Proceed with starting the next turn (patience refill, card draw, AI turn trigger).
    *   **File:** `js/components/Gameplay.js`
    *   **Action:** Add a score display element to the UI and update it in `updateUI()`. Add element to `index.html` and style in `css/components/gameplay.css`.

## Phase 5: Basic Opponent AI

**Goal:** Implement a simple opponent that can play cards.

1.  **Create AI Module:**
    *   **File:** `js/game/opponentAI.js` (Create)
    *   **Action:** Define AI logic.
        *   `function opponentTurn(opponentHand, opponentBoard, opponentPatience, gameEngine)`:
            *   Simple Logic: Find the first card in `opponentHand` that costs `<= opponentPatience`.
            *   If found, "play" it: move from hand to board, deduct cost, trigger its 'on play' effects via `gameEngine` or `abilities.js`.
            *   (Needs reference to `gameEngine` to modify opponent state and trigger effects).

2.  **Integrate AI Turn:**
    *   **File:** `js/game/GameEngine.js`
    *   **Action:**
        *   Add `opponentPatience`, `opponentMaxPatience` properties, initialized like the player's (3/3).
        *   Modify game loop (likely at the *start* of `endTurn` or in a dedicated `processOpponentTurn` phase):
            *   Call `opponentTurn(this.opponentHand, this.opponentBoard, this.opponentPatience, this)`.
            *   Update opponent's patience based on AI actions.
        *   The opponent needs a deck and to draw cards similar to the player. Implement opponent deck creation, shuffling, and drawing in `startGame` and potentially at the start of their turn.

## Phase 6: Combat Animations & Sequencing

**Goal:** Make combat visually engaging and easy to follow.

1.  **Define Attack Animations:**
    *   **File:** `css/components/card.css` (or new `animations.css`)
    *   **Action:** Create CSS keyframe animations for:
        *   `attack-move`: Card slightly moves towards the target.
        *   `attack-impact`: Target card shakes or flashes briefly.
        *   `stat-change`: Brief highlight or pulse on the stat number that changes.
        *   `card-destroy`: Card fades out or flips over dramatically.

2.  **Implement Animation Control:**
    *   **File:** `js/game/mechanics/combat.js`
    *   **Action:** Modify the combat loop and `performAttack`.
        *   Make `resolveCombat` and potentially helper functions `async`.
        *   Before damage calculation in `performAttack`, get the DOM elements for the `attackerCard` and `targetCard` (requires passing `Gameplay` instance or a lookup mechanism).
        *   Add CSS classes to trigger `attack-move` on the attacker. Use `await delay(duration)` (helper function using `setTimeout`).
        *   Add CSS classes for `attack-impact` on the target. `await delay(duration)`.
        *   After damage calculation, update the `textContent` of stat elements and trigger `stat-change` animation. `await delay(duration)`.
        *   Remove animation classes.
    *   **File:** `js/components/Gameplay.js` (or new `AnimationManager.js`)
    *   **Action:** Provide a way for `combat.js` to find card elements (e.g., add `data-card-id` attribute to card elements and use `document.querySelector`). Handle adding/removing animation classes based on calls from `combat.js`. Implement the `delay` helper function.

## Phase 7: Refinement & Testing

**Goal:** Ensure the game works correctly, is balanced, and feels good to play.

1.  **Test Thoroughly:** Playtest the game loop focusing on:
    *   Correct stat/cost calculations.
    *   Ability triggers (on play, on death, shield, stealth, auras).
    *   Combat sequence, damage calculation, and direct attacks.
    *   Patience and Sanity tracking.
    *   Score calculation.
    *   AI behavior (basic for now).
    *   Animations and timing.
2.  **Balance:** Adjust base stats, costs, ability effects, starting Sanity, and Patience gain as needed for a reasonable difficulty curve and engaging gameplay.
3.  **Improve UI/UX:** Add visual cues for stealth, shield, low sanity, etc. Ensure animations are clear and don't take too long.





# Battleground Mechanics: Incremental Update Plan
This document describes a step-by-step process to evolve the existing battleground (gameplay) system. Each step focuses on adding one small, testable piece of functionality and splitting it into the smallest logical modules/files.

---

## 1. Create a battleground-specific configuration
1. Create `js/config/battlegroundConfig.js`  
   - Export an object that defines:
     - `DEFAULT_COST = 2`
     - `COST_PER_TAG = 1`
     - `BASE_STATS = { Games: {atk:1, hp:1}, Tools:{atk:2, hp:1}, Motley:{atk:1, hp:2}, Informational:{atk:2, hp:2} }`
     - A list of recognized tags and their effect hooks (names only).

2. Import this in your main engine modules once it's ready.

---

## 2. Extract cost‐calculation into its own module
1. Create `js/game/mechanics/costCalculator.js`  
   - Export `function computeCost(tags: string[]): number`:
js
2. Update `GameCard` constructor (in `js/game/GameCard.js` or a new subclass) to call `computeCost(project.tags)` instead of using a hard-coded cost.

---

## 3. Define tag‐effect hooks
1. Create `js/game/mechanics/tagEffects.js`  
   - Export named handlers for each tag, e.g. `onPlay_WIP(engine, card)`, `onDeath_Test(engine, card)`, etc.
   - Each handler implements only that single effect.
2. Export a map/object:
js
---

## 4. Wire tag effects into the play/death lifecycle
1. Refactor your game engine to emit lifecycle events:
   - `engine.emit('cardPlayed', card)`
   - `engine.emit('cardDied', card, killer)`
2. Install or create a minimal EventEmitter in `js/game/utils/EventBus.js`.
3. In your central engine file (`js/game/engine.js`):
   - After placing a card on board, fire `'cardPlayed'`.
   - After a card’s health drops to 0, fire `'cardDied'`.
4. In a new bootstrap module `js/game/BattlegroundSetup.js`:
   - Import `TAG_HANDLERS` and subscribe to your bus:
js
---

## 5. Add base stats to each card on creation
1. Create or update module `js/game/mechanics/baseStats.js`:
js
2. In `GameCard` constructor (or a factory in `js/game/GameCardFactory.js`), call `applyBaseStats(this)` before any tag buffs.

---

## 6. Update your UI templates and CSS
1. **Template**: Modify `index.html`’s `<template id="card-template">`:
   - Move `.card-cost` into card-front bottom-center (between category + button).
2. **CSS**:
   - Create `css/components/card-cost.css`:
css
3. Import it in `css/main.css`.

---

## 7. Factor opponent AI into its own module
1. Create directory `js/game/ai/` with `OpponentAI.js`.  
   - Export a class `OpponentAI` with method `takeTurn(engine)`.  
   - For now: sort hand by cost ascending, play as many cards as budget allows.
2. Inject `OpponentAI` into `GameEngine` or into a new orchestrator.

---

## 8. Extract combat resolution into a combat phase module
1. Create `js/game/combat/CombatPhase.js`:
   - Export `async function runCombatPhase(engine, uiCallbacks)`:
     1. Decide first attacker.
     2. Loop turns: pick random attacker and defender, apply damage, await UI animation callback.
     3. Once one side empty, handle direct hits and score/sanity adjustments.
2. Factor helper functions:
   - `chooseFirstAttacker(boards)`
   - `resolveSingleAttack(attacker, defender)`
   - `finalDirectAttack(remainingCards, targetPlayer)`

---

## 9. Build a game-loop orchestration module
1. Create `js/game/GameLoop.js`:
   - Export `async function playRound(engine, opponentAI, ui)`:
     1. `await opponentAI.takeTurn(engine)`
     2. `await ui.waitForPlayerEndTurn()`
     3. `await runCombatPhase(engine, ui)`
     4. Check engine.sanity → end or loop
2. Caller (`js/components/Gameplay.js`) calls into `playRound()` instead of directly into engine methods.

---

## 10. Hook up UI animations and callbacks
1. In `js/components/Gameplay.js`:
   - Provide UI hooks: `ui.animatePlay(cardEl)`, `ui.animateAttack(attEl, defEl)`, `ui.animateDeath(cardEl)`, `ui.animateDirectHit(...)`.
2. Pass these hooks into `playRound(..., ui)`.
3. Create CSS keyframes in `css/animations/combat.css` and import them.

---

## 11. Update turn management & resources
1. In `battlegroundConfig.js`: add `STARTING_PATIENCE = 3`, `PATIENCE_PER_TURN = 1`, `MAX_PATIENCE = 10`.
2. Adjust engine’s `startGame()` to use these.
3. In UI, update patience display with start/mid/end values.

---

## 12. Incorporate score tracking and high-score submission
1. Extend engine state with `score = 0`.
2. In `CombatPhase`, whenever opponent is directly attacked, `engine.score += damage`.
3. At game over, emit `'gameOver'` event with score.  
4. In `js/components/Gameplay.js`, listen for `'gameOver'` and call a new `HighScore.submit(score)` (stub in `js/utils/highScore.js`).