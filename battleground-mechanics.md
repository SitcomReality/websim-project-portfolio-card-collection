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

**Opponent (`Opponent.js`):** ✅ (Core structure) 🟡 (AI Interaction)

*   ✅ Holds `deck`, `hand`, `board`, `discardPile`.
*   ✅ Tracks `patience`, `maxPatience`, `fatigueCounter`. (No sanity/score tracked for opponent currently).
*   ✅ `initialize`: Sets up initial state, deck, hand.
*   ✅ `drawStartingHand`, `drawCard`: Manages drawing, handles hand limit and fatigue (logged).
*   ✅ `startTurn`: Gains resources, draws card, resets card attack states.
*   ✅ `performTurnActions`: Delegates to `OpponentAI.executeTurn`. ✅
*   ✅ `triggerEndOfTurnEffects`: Calls `applyEndOfTurnEffects` for the opponent's board. ✅
*   ✅ `restorePatience`: Modifies opponent resources. ✅
*   🟡 **Needs Refinement:** Currently, the `OpponentAI` modifies the opponent's state (hand, board, patience) directly through the `gameEngine` reference. This should be refactored so the AI tells the `Opponent` instance *what* to do (e.g., `opponent.playCard(cardId)`), and the `Opponent` class handles its own state changes.

## 4. Opponent AI (`js/game/OpponentAI.js`) 🟡

Determines the opponent's actions.

*   ✅ `executeTurn`: Contains the logic for the opponent's turn.
*   ✅ Basic Logic: Finds cheapest playable cards and plays them sequentially until resources/board space run out.
*   ✅ Correctly identifies playable cards based on cost and board space.
*   ✅ Attempts to trigger UI animations (`uiManager.animateOpponentPlayCard`).
*   ✅ Attempts to apply play effects and auras after playing a card.
*   🟡 **Needs Refactoring (Major):** As mentioned above, the AI directly manipulates the `gameEngine.opponent` state (hand, board, patience). It should call methods on the `Opponent` instance provided by the `gameEngine` instead.
    *   **Action:** Create an `opponent.playCard(cardId)` method in `Opponent.js`.
    *   **Action:** Modify `OpponentAI.executeTurn` to call `this.gameEngine.opponent.playCard(cardToPlay.id)` instead of directly splicing arrays and setting patience. Ensure the `Opponent.playCard` method returns success/failure.
    *   **Action:** Ensure `applyOnPlayEffects` and `applyAuraEffects` are correctly called after a successful opponent card play (either within `Opponent.playCard` or immediately after it returns true in the AI loop).
*   ⏳ **Needs Enhancement (Future):** The current AI logic is very basic (play cheapest). Future enhancements could include:
    *   Considering card effects/synergies.
    *   Prioritizing removal or board control.
    *   Holding back cards strategically.
    *   Trading minions effectively during combat decisions (currently combat is random).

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

## Summary & Next Steps for Opponent AI

The core game loop, turn structure, player actions, and basic combat are implemented. The opponent exists and follows the turn structure but needs refinement in how its AI interacts with its own state.

1.  **Refactor `OpponentAI.js` and `Opponent.js`:** Implement `Opponent.playCard(cardId)` and have the AI call this method instead of modifying state directly. This is the immediate priority to make the current AI logic function correctly within the game's structure.
2.  **Enhance AI Logic (Future):** Improve the `OpponentAI.executeTurn` logic beyond simply playing the cheapest card.


