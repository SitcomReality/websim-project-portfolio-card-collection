# Battleground Mechanics Implementation Guide

This document outlines the core mechanics for the Portfolio Battleground game mode.

**Status Key:**
*   ✅ = Implemented & Integrated
*   🟡 = Partially Implemented / Needs Refinement / Needs Integration
*   ⏳ = Planned / Not Yet Implemented
*   ❌ = Deprecated / Removed

## 1. GameCard (`js/game/GameCard.js`) ✅

Represents a project card when used in the game.

**Properties:**

*   ✅ `project`: Original project data
*   ✅ `id`: Unique identifier (from project)
*   ✅ `basePower`, `baseHealth`, `cost`: Calculated or from `project.gameAttributes`
*   ✅ `power`, `health`, `maxHealth`: Current stats including buffs/damage
*   ✅ `auraPowerBonus`, `auraHealthBonus`: Bonuses from ongoing auras
*   ✅ `hasShield`, `isStealthed`, `canAttack`: Status effects
*   ✅ `abilityText`: Text description of the card's ability

**Methods:**

*   ✅ `calculateBasePower`, `calculateBaseHealth`, `calculateCost`: Default stat calculations
*   ✅ `takeDamage(amount, gameEngine)`: Reduces health, handles shield, triggers `onDamaged` effects (via `abilities.js`)
*   ✅ `heal(amount)`: Restores health
*   ✅ `buff(powerIncrease, healthIncrease)`: Increases base stats
*   ✅ `applyAuraBuffs(powerBonus, healthBonus)`: Applies temporary aura stats
*   ✅ `recalculateStats()`: Updates current power/maxHealth based on base stats and aura bonuses
*   ✅ `attack()`: Consumes attack action, removes stealth
*   ✅ `gainShield`, `loseShield`, `gainStealth`, `loseStealth`: Manage status effects
*   ✅ `resetTurn()`: Resets `canAttack` to true
*   ✅ `isDestroyed()`: Checks if health <= 0
*   ✅ `canBePlayed(currentPatience)`: Checks if cost is met
*   ✅ `clone()`: Creates a copy (currently unused)

## 2. Game State & Core Loop (`js/game/GameState.js`, `js/game/engine.js`, `js/game/TurnManager.js`) ✅

Manages the overall flow of the game.

*   ✅ `GameState`: Tracks turn number, whose turn it is, game over status, winner.
*   ✅ `GameEngine`: Initializes game, player, opponent, deck, turn manager. Provides access to game state and player/opponent data. Handles core actions like `startGame`, `playerDrawCard`, `playCard`, `endTurn`.
*   ✅ `TurnManager`:
    *   ✅ Handles the overall turn sequence (player -> opponent -> combat -> next player).
    *   ✅ Manages starting player/opponent turns (resource gain, card draw, status resets).
    *   ✅ Integrates opponent AI actions (`opponent.performTurnActions`).
    *   ✅ Triggers end-of-turn effects for both players (`applyEndOfTurnEffects`).
    *   ✅ Initiates combat phase (`combatResolver.resolveCombat`).
    *   ✅ Checks for and handles game over conditions.
    *   ✅ Uses `async/await` to manage sequential actions and delays.

## 3. Player & Opponent (`js/game/Player.js`, `js/game/Opponent.js`) ✅

Represent the player and the AI opponent.

**Player (`Player.js`):** ✅

*   ✅ Holds `deck`, `hand`, `board`, `discardPile`.
*   ✅ Tracks `sanity`, `patience`, `maxPatience`, `score`, `fatigueCounter`.
*   ✅ `initialize`: Sets up initial state, deck, hand.
*   ✅ `drawStartingHand`, `drawCard`: Manages drawing, handles hand limit and fatigue.
*   ✅ `playCard`: Validates playability, moves card, deducts cost, triggers play effects/auras.
*   ✅ `startTurn`: Gains resources, draws card, resets card attack states.
*   ✅ `triggerEndOfTurnEffects`: Calls `applyEndOfTurnEffects` for the player's board.
*   ✅ `takeDamage`, `healSanity`, `restorePatience`, `addScore`: Modifies player resources.
*   ✅ `isDefeated`: Checks if sanity <= 0.

**Opponent (`Opponent.js`):** ✅

*   ✅ Holds `deck`, `hand`, `board`, `discardPile`.
*   ✅ Tracks `patience`, `maxPatience`, `fatigueCounter`. (No sanity/score tracked for opponent currently).
*   ✅ `initialize`: Sets up initial state, deck, hand.
*   ✅ `drawStartingHand`, `drawCard`: Manages drawing, handles hand limit and fatigue (logged).
*   ✅ `startTurn`: Gains resources, draws card, resets card attack states.
*   ✅ `performTurnActions`: Delegates to `OpponentAI.executeTurn`.
*   ✅ `playCard`: Method for the opponent to play a card. Handles validation, state change, cost deduction, triggers animation, play effects, and auras internally. Returns success/failure.
*   ✅ `triggerEndOfTurnEffects`: Calls `applyEndOfTurnEffects` for the opponent's board.
*   ✅ `restorePatience`: Modifies opponent resources.

## 4. Opponent AI (`js/game/OpponentAI.js`) 🟡 (Basic Scoring Implemented) ⏳ (Needs More Enhancement)

Determines the opponent's actions.

*   ✅ `executeTurn`: Contains the logic for the opponent's turn.
*   ✅ **(Improved)** Implements a basic scoring system (`scoreCardPlay`) to evaluate playable cards based on stats, cost, effects (damage, draw, buffs), defensive value, and board presence.
*   ✅ Plays the highest-scoring playable card first.
*   ✅ Continues playing cards if resources/space allow, re-evaluating the best play each time.
*   ✅ Correctly calls `this.gameEngine.opponent.playCard(cardId)`.
*   ⏳ **Needs Enhancement (Future):** The current AI logic is improved but still relatively simple. Future enhancements could include:
    *   More sophisticated evaluation of card effects/synergies (e.g., checking specific targets for buffs/damage).
    *   Prioritizing removal of high-threat player minions.
    *   Holding back cards strategically (e.g., saving removal for bigger threats).
    *   Improving combat decisions (currently combat target selection is random in `CombatResolver`).

## 5. Card Mechanics (`js/game/mechanics/`) ✅

Handle specific card interactions and effects.

*   **Abilities (`abilities.js`):** ✅
    *   ✅ `applyOnPlayEffects`: Handles effects triggered when a card enters the board (e.g., 'WIP' buff, 'Complete' shield, draw card). Uses tags and basic ability text checks.
    *   ✅ `applyOnDeathEffects`: Handles effects triggered when a card is destroyed (e.g., 'Test' damage).
    *   ✅ `applyEndOfTurnEffects`: Handles effects triggering at turn end (e.g., 'Space Exploration Game' damage).
    *   ✅ `applyOnDamagedEffects`: Handles effects when a card survives damage (e.g., 'Vintage Code Editor' patience restore).
*   **Auras (`auras.js`):** ✅
    *   ✅ `applyAuraEffects`: Calculates and applies ongoing stat bonuses from cards on the board (e.g., 'Popular' tag synergy). Correctly recalculates stats on affected cards.
*   **Combat (`combat.js`):** ✅
    *   ✅ `CombatResolver`: Manages the combat phase logic.
    *   ✅ Determines attack order.
    *   ✅ Handles board-vs-board combat loop (random attacker/defender selection currently).
    *   ✅ Calculates damage and retaliation damage.
    *   ✅ Calls `card.takeDamage`.
    *   ✅ `cleanupBoard`: Removes destroyed cards, triggers `applyOnDeathEffects`, handles potential chain reactions, re-applies auras. Uses a safety counter.
    *   ✅ Handles direct attacks to Player (Sanity) or Opponent (Score) if one board is empty.
    *   ✅ Integrates UI animations for attacks, deaths, direct hits.
*   **Effects (`effects.js`):** ❌ (Deprecated)
    *   This file is no longer used; its functionality is covered by `abilities.js` and `auras.js`.

## 6. UI & Rendering (`js/game/UIManager.js`, `js/components/GameplayRenderer.js`, `js/components/GameplayController.js`) ✅

Manage the visual presentation and user interaction for the game.

*   ✅ `UIManager`: Handles direct DOM manipulations for resources, toasts, animations, game over display, card status indicators (shield, stealth). Provides `delay`. Manages card element registration/unregistration.
*   ✅ `GameplayRenderer`: Renders the player hand, player board, and opponent board based on game state. Creates/updates/removes card elements using `Card.js`. Updates card visuals (stats, playable status).
*   ✅ `GameplayController`: Handles user input events (draw, end turn, restart, play card click). Calls corresponding `GameEngine` methods. Updates button/interaction states based on game state.

## Summary & Next Steps

The core game loop, turn structure, player actions, and basic combat are implemented. The opponent AI now uses a simple scoring mechanism to prioritize plays beyond just the cheapest card, making it slightly more strategic.

1.  **Refactor `OpponentAI.js` and `Opponent.js`:** ✅ Completed.
2.  **Implement Basic AI Scoring:** ✅ Completed. AI now scores plays based on stats, cost, effects, etc.
3.  **Enhance AI Logic (Future):** Improve the `OpponentAI.executeTurn` scoring or add more complex decision-making (e.g., target prioritization, saving cards).
4.  **Improve Combat AI (Future):** Enhance `CombatResolver` or add AI logic to choose attack targets more intelligently instead of randomly.

