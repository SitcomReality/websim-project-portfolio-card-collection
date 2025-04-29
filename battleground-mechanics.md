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

```javascript
// js/game/GameCard.js
export class GameCard {
    constructor(project) {
        this.project = project;
        this.id = project.id;
        this.tags = project.tags || [];
        this.category = project.category;

        this.basePower = this.calculateBasePower(this.category);
        this.baseHealth = this.calculateBaseHealth(this.category);
        this.power = this.basePower;
        this.health = this.baseHealth;
        this.maxHealth = this.baseHealth;
        this.cost = this.calculateCost(this.tags);

        this.hasShield = false;
        this.isStealthed = false;
        this.canAttack = true;
        this.ability = project.gameAttributes?.ability || '';
    }

    calculateBasePower(category) {
        const baseStats = {
            Games: { attack: 1, health: 1 },
            Tools: { attack: 2, health: 1 },
            Motley: { attack: 1, health: 2 },
            Informational: { attack: 2, health: 2 }
        };

        return category ? baseStats[category]?.attack || 1 : 1;
    }

    calculateBaseHealth(category) {
        const baseStats = {
            Games: { attack: 1, health: 1 },
            Tools: { attack: 2, health: 1 },
            Motley: { attack: 1, health: 2 },
            Informational: { attack: 2, health: 2 }
        };

        return category ? baseStats[category]?.health || 1 : 1;
    }

    calculateCost(tags) {
        const defaultCost = 2;
        const tagCost = tags.length;

        return defaultCost + tagCost;
    }

    takeDamage(amount) {
        if (this.hasShield) {
            this.hasShield = false;
            return false; // Card not destroyed, shield absorbed damage
        }

        this.health -= amount;
        return this.health <= 0; // Return true if card is destroyed
    }

    attack() {
        this.canAttack = false;
        this.isStealthed = false; // Lose stealth after attacking
    }

    buff(powerIncrease, healthIncrease) {
        this.power += powerIncrease;
        this.health += healthIncrease;
        this.maxHealth += healthIncrease;
    }

    resetTurn() {
        this.canAttack = true;
    }
}

// js/game/mechanics/abilities.js
export function applyOnPlayEffects(card, board, gameEngine) {
    const tags = card.tags || [];

    if (tags.includes('WIP')) {
        const otherCards = board.filter(c => c.id !== card.id);
        if (otherCards.length > 0) {
            const randomCard = otherCards[Math.floor(Math.random() * otherCards.length)];
            randomCard.buff(1, 1);
        }
    }

    if (tags.includes('Complete')) {
        card.hasShield = true;
    }

    if (tags.includes('Abandonware')) {
        card.isStealthed = true;
    }

    if (tags.includes('Recommended')) {
        board.forEach(c => {
            if (c.id !== card.id) c.buff(1, 0);
        });
    }

    if (tags.includes('Updated')) {
        board.forEach(c => {
            if (c.id !== card.id) c.buff(0, 1);
        });
    }
}

// js/game/mechanics/combat.js
export class CombatResolver {
    constructor(gameEngine, uiManager) {
        this.gameEngine = gameEngine;
        this.uiManager = uiManager;
    }

    async resolveCombat(playerBoard, opponentBoard) {
        if (playerBoard.length === 0 && opponentBoard.length === 0) {
            return; // No combat to resolve
        }

        let playerTurn = playerBoard.length >= opponentBoard.length;
        if (playerBoard.length === opponentBoard.length) {
            playerTurn = Math.random() < 0.5;
        }

        while (playerBoard.length > 0 && opponentBoard.length > 0) {
            if (playerTurn) {
                await this.performAttack(playerBoard, opponentBoard);
            } else {
                await this.performAttack(opponentBoard, playerBoard);
            }

            playerTurn = !playerTurn;
        }

        if (playerBoard.length > 0 && opponentBoard.length === 0) {
            await this.directAttack(playerBoard, false);
        } else if (opponentBoard.length > 0 && playerBoard.length === 0) {
            await this.directAttack(opponentBoard, true);
        }
    }

    async performAttack(attackerBoard, defenderBoard) {
        const validDefenders = defenderBoard.filter(card => !card.isStealthed);

        if (validDefenders.length === 0) {
            return; // No valid targets
        }

        const validAttackers = attackerBoard.filter(card => card.canAttack);
        if (validAttackers.length === 0) {
            return; // No cards can attack
        }

        const attacker = validAttackers[Math.floor(Math.random() * validAttackers.length)];
        const defender = validDefenders[Math.floor(Math.random() * validDefenders.length)];

        await this.uiManager.animateAttack(attacker, defender);

        const attackerDestroyed = defender.takeDamage(attacker.power);
        const defenderDestroyed = attacker.takeDamage(defender.power);

        attacker.attack();

        if (attackerDestroyed) {
            await this.handleDestroyedCard(defender, defenderBoard, attackerBoard);
        }

        if (defenderDestroyed) {
            await this.handleDestroyedCard(attacker, attackerBoard, defenderBoard);
        }

        await new Promise(resolve => setTimeout(resolve, 500));
    }

    async handleDestroyedCard(card, board, opponentBoard) {
        applyOnDeathEffects(card, opponentBoard, this.gameEngine);

        const index = board.findIndex(c => c.id === card.id);
        if (index !== -1) {
            board.splice(index, 1);
        }

        await this.uiManager.animateCardDestroyed(card);

        applyAuraEffects(board);
    }

    async directAttack(board, attackingPlayer) {
        let totalDamage = board.reduce((sum, card) => sum + card.power, 0);

        await this.uiManager.animateDirectAttack(board, attackingPlayer);

        if (attackingPlayer) {
            this.gameEngine.takeDamage(totalDamage);
        } else {
            this.gameEngine.addScore(totalDamage);
        }
    }
}

// js/game/opponentAI.js
export class OpponentAI {
    constructor(gameEngine) {
        this.gameEngine = gameEngine;
    }

    async executeTurn() {
        const { opponentHand, opponentBoard, opponentPatience } = this.gameEngine;

        const playableCards = [...opponentHand]
            .filter(card => card.cost <= opponentPatience)
            .sort((a, b) => a.cost - b.cost);

        for (const card of playableCards) {
            if (card.cost <= this.gameEngine.opponentPatience && opponentBoard.length < this.gameEngine.MAX_BOARD_CARDS) {
                const index = opponentHand.findIndex(c => c.id === card.id);
                if (index !== -1) {
                    const playedCard = opponentHand.splice(index, 1)[0];

                    this.gameEngine.opponentPatience -= playedCard.cost;

                    opponentBoard.push(playedCard);

                    applyOnPlayEffects(playedCard, opponentBoard, this.gameEngine);
                    applyAuraEffects(opponentBoard);

                    await this.gameEngine.uiManager.animateOpponentPlayCard(playedCard);
                }
            }
        }

        if (opponentHand.length < this.gameEngine.MAX_HAND_CARDS) {
            this.gameEngine.drawOpponentCard();
        }
    }
}

// js/game/UIManager.js
export class UIManager {
    constructor() {
        this.playerBoardElement = document.getElementById('player-board');
        this.opponentBoardElement = document.getElementById('opponent-side');
        this.scoreElement = document.getElementById('score-value');
        this.sanityElement = document.getElementById('sanity-value');
    }

    getCardElement(card, isOpponent = false) {
        const container = isOpponent ? this.opponentBoardElement : this.playerBoardElement;
        return container.querySelector(`[data-card-id="${card.id}"]`);
    }

    async animateAttack(attacker, defender) {
        const attackerEl = this.getCardElement(attacker, false);
        const defenderEl = this.getCardElement(defender, true);

        if (!attackerEl || !defenderEl) return;

        attackerEl.classList.add('attacking');
        await this.delay(250);

        defenderEl.classList.add('hit');

        this.updateCardStats(attacker);
        this.updateCardStats(defender);

        await this.delay(500);

        attackerEl.classList.remove('attacking');
        defenderEl.classList.remove('hit');
    }

    async animateCardDestroyed(card) {
        const cardEl = this.getCardElement(card);
        if (!cardEl) return;

        cardEl.classList.add('destroyed');
        await this.delay(800);

        if (cardEl.parentNode) {
            cardEl.parentNode.removeChild(cardEl);
        }
    }

    async animateDirectAttack(board, attackingPlayer) {
        const boardEl = attackingPlayer ? this.opponentBoardElement : this.playerBoardElement;
        const cardElements = boardEl.querySelectorAll('.card');

        for (const el of cardElements) {
            el.classList.add('direct-attacking');
        }

        await this.delay(600);

        for (const el of cardElements) {
            el.classList.remove('direct-attacking');
        }

        if (attackingPlayer) {
            this.updateSanity();
        } else {
            this.updateScore();
        }
    }

    async animateOpponentPlayCard(card) {
        await this.delay(300);
    }

    updateCardStats(card) {
        const cardEl = this.getCardElement(card);
        if (!cardEl) return;

        const powerEl = cardEl.querySelector('.card-game-power');
        const healthEl = cardEl.querySelector('.card-game-health');

        if (powerEl) {
            powerEl.textContent = card.power;
            powerEl.classList.add('stat-changed');
            setTimeout(() => powerEl.classList.remove('stat-changed'), 500);
        }

        if (healthEl) {
            healthEl.textContent = card.health;
            healthEl.classList.add('stat-changed');
            setTimeout(() => healthEl.classList.remove('stat-changed'), 500);
        }
    }

    updateScore(score) {
        if (this.scoreElement) {
            this.scoreElement.textContent = score;
        }
    }

    updateSanity(sanity) {
        if (this.sanityElement) {
            this.sanityElement.textContent = sanity;
        }
    }

    delay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
}