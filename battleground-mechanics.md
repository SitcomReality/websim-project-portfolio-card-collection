# Battleground Mechanics Implementation Guide

This document outlines the core mechanics for the Portfolio Battleground game mode.

## 1. GameCard (`js/game/GameCard.js`)

Represents a project card when used in the game.

**Properties:**

*   `project`: Original project data.
*   `id`: Unique identifier (from project).
*   `tags`, `category`: From project data.
*   `basePower`, `baseHealth`: Calculated based on `category`.
*   `power`, `health`, `maxHealth`: Current stats, affected by buffs/damage.
*   `auraPowerBonus`, `auraHealthBonus`: Bonuses applied by auras.
*   `cost`: Calculated based on `tags`.
*   `hasShield`: Boolean, absorbs one instance of damage.
*   `isStealthed`: Boolean, cannot be targeted by attacks (but can be hit by random effects). Loses stealth when attacking.
*   `canAttack`: Boolean, determines if the card can initiate an attack this turn. Reset at the start of the owner's turn. Set to `false` when played or after attacking.
*   `ability`: Text description (currently only used for display and basic effects in `effects.js`, not complex logic).

**Methods:**

*   `calculateBasePower`, `calculateBaseHealth`, `calculateCost`: Determine initial stats.
*   `takeDamage(amount)`: Reduces health, handles shield, returns `true` if destroyed.
*   `heal(amount)`: Increases health up to `maxHealth`.
*   `buff(powerIncrease, healthIncrease)`: Increases *base* stats and current health/maxHealth. Calls `recalculateStats`.
*   `applyAuraBuffs(powerBonus, healthBonus)`: Sets aura bonuses and recalculates stats. Handles health adjustments based on delta in aura health bonus.
*   `recalculateStats()`: Updates `power` and `maxHealth` based on `baseStats` and `auraBonuses`. Ensures health doesn't exceed new maxHealth.
*   `attack()`: Marks the card as having attacked (`canAttack = false`), removes stealth if present.
*   `gainShield()`, `loseShield()`, `gainStealth()`, `loseStealth()`: Manage status effects.
*   `resetTurn()`: Sets `canAttack = true`.
*   `isDestroyed()`: Returns `true` if `health <= 0`.
*   `canBePlayed(currentPatience)`: Returns `true` if card `cost <= currentPatience`.
*   `clone()`: Creates a copy (useful for simulations or history).

## 2. Abilities & Effects (`js/game/mechanics/abilities.js`, `auras.js`, `effects.js`)

Handles effects triggered by card plays, deaths, or ongoing auras.

*   **`abilities.js`:**
    *   `applyOnPlayEffects(card, friendlyBoard, enemyBoard, gameState, isPlayerPlaying, uiManager)`: Triggered when a card enters the board.
        *   Handles effects like 'WIP' (buff random friendly), 'Complete' (gain Shield), 'Abandonware' (gain Stealth), 'Recommended' (buff friendly attack), 'Updated' (buff friendly health).
        *   Calls `applyAuraEffects` *after* immediate effects resolve.
    *   `applyOnDeathEffects(card, enemyBoard, gameEngine, uiManager)`: Triggered when a card's health drops to 0 or less.
        *   Handles 'Test' (deal damage equal to power at death to random enemy).
        *   Called by `CombatResolver.cleanupBoard`.
*   **`auras.js`:**
    *   `applyAuraEffects(board, uiManager)`: Calculates and applies ongoing effects from cards on a board.
        *   Iterates through each card on the board.
        *   Calculates total aura bonuses for each card based on *other* cards present (e.g., 'Popular' tag grants +1 Attack for each *other* 'Popular' card).
        *   Applies the calculated bonuses using `card.applyAuraBuffs(powerBonus, healthBonus)`.
        *   Triggers UI updates (`uiManager.updateCardStats`).
        *   Called after playing a card, after a card dies, or whenever board state changes might affect auras.
*   **`effects.js`:**
    *   `applyCardEffects(card, gameEngine)`: Placeholder for parsing ability text (e.g., "Draw a card"). Currently minimal implementation, not fully integrated.

## 3. Combat (`js/game/mechanics/combat.js`)

Handles the combat phase at the end of the opponent's turn.

*   **`CombatResolver` Class:**
    *   `resolveCombat()`: Orchestrates the entire combat phase.
        1.  Checks if combat occurs (both boards have cards) or if a direct attack happens.
        2.  Determines who attacks first if boards clash.
        3.  Enters an **Attack Loop** if boards clash:
            *   Alternates attackers (`performAttackTurn`).
            *   Cleans up destroyed cards (`cleanupBoard`) after *each* attack resolves, handling death effects and potential chain reactions.
            *   Loop continues until one board is empty.
        4.  Performs **Direct Attack Phase** (`performDirectAttack`) if one board remains.
        5.  Updates player sanity/score.
        6.  Calls UI methods (`showCombatStart`, `showCombatEnd`, `animateAttack`, `animateCardDestroyed`, `animateDirectAttack`).
    *   `performAttackTurn(attackingBoard, defendingBoard, attackerName)`:
        *   Selects a random valid attacker (`canAttack=true`, `power>0`).
        *   Selects a random valid defender (`isStealthed=false`).
        *   Calls `uiManager.animateAttack`.
        *   Calculates damage and retaliation damage.
        *   Calls `takeDamage` on both cards.
        *   Calls `attacker.attack()` to mark it as having acted.
        *   Updates UI for both cards.
    *   `cleanupBoard(boardToCheck, otherBoard)`:
        *   Iterates through `boardToCheck`, identifying cards with `health <= 0`.
        *   Removes destroyed cards from the logical board *first*.
        *   Animates destruction (`uiManager.animateCardDestroyed`) and unregisters elements (`uiManager.unregisterCardElement`).
        *   Triggers `applyOnDeathEffects` for each destroyed card.
        *   **Recursively calls itself** to handle chain reactions caused by death effects (with safety counter).
        *   Calls `applyAuraEffects` if the board state changed.
    *   `performDirectAttack(attackingBoard, isOpponentAttacking)`:
        *   Calculates total damage from `attackingBoard`.
        *   Calls `uiManager.animateDirectAttack`.
        *   Calls `gameEngine.player.takeDamage` or `gameEngine.player.addScore`.
        *   Updates player resource UI.

## 4. Player & Opponent (`js/game/Player.js`, `js/game/Opponent.js`, `js/game/OpponentAI.js`)

Manage player/opponent state, deck, hand, board, and resources.

*   **`Player` Class:**
    *   Manages `sanity`, `patience`, `score`, `deck`, `hand`, `board`, `discardPile`.
    *   `initialize()`: Creates and shuffles deck, draws starting hand.
    *   `drawCard()`: Uses `DeckManager` to draw, handles hand limit.
    *   `playCard(cardId, gameState, opponent)`:
        *   Validates playability (cost, board space).
        *   Moves card from hand to board.
        *   Deducts cost.
        *   Sets `canAttack = false` (summoning sickness).
        *   Calls `applyOnPlayEffects`.
        *   Calls `applyAuraEffects` for both boards.
        *   Triggers UI feedback (`animateCardCannotPlay`).
    *   `startTurn()`: Increases max patience, refills patience, draws card, calls `resetTurnState`.
    *   `resetTurnState()`: Calls `card.resetTurn()` for all board cards.
    *   `takeDamage(amount)`, `healSanity(amount)`, `addScore(amount)`.
    *   `isDefeated()`: Checks if `sanity <= 0`.
*   **`Opponent` Class:**
    *   Similar structure to `Player` but manages opponent state.
    *   Contains an instance of `OpponentAI`.
    *   `performTurnActions()`: Delegates decision-making to `OpponentAI.executeTurn()`.
*   **`OpponentAI` Class:** (`js/game/OpponentAI.js`)
    *   `executeTurn()`: Contains the logic for the opponent's turn.
        *   Currently plays the cheapest playable cards first until out of patience or board space.
        *   Calls `applyOnPlayEffects` and `applyAuraEffects`.
        *   Uses `uiManager` for animations (`animateOpponentPlayCard`).

## 5. Game Flow & State (`js/game/GameState.js`, `js/game/TurnManager.js`, `js/game/engine.js`)

Orchestrate the game turns, state transitions, and interaction between components.

*   **`GameState` Class:**
    *   Tracks `turn`, `isPlayerTurn`, `gameOver`, `winner`.
    *   Simple state machine.
*   **`TurnManager` Class:**
    *   Manages the sequence of turns and phases using async/await.
    *   `startGame()`: Initializes player turn.
    *   `playerEndTurn()`: Transitions to opponent's turn, waits for opponent actions and combat.
    *   `startOpponentTurn()`: Opponent draws, resets, performs actions (`opponent.performTurnActions`), then starts combat.
    *   `startCombatPhase()`: Calls `combatResolver.resolveCombat()`, checks game over.
    *   `startNextPlayerTurn()`: Increments turn counter, transitions back to player.
    *   `checkGameOverConditions()`: Checks player sanity after combat/effects.
    *   `handleGameOver()`: Notifies UI.
*   **`GameEngine` Class:**
    *   Central hub, holds instances of `GameState`, `DeckManager`, `Player`, `Opponent`, `TurnManager`, `CombatResolver`, `UIManager`.
    *   Provides state accessors (`getGameState`, `getPlayerState`, `getOpponentState`).
    *   Exposes player actions (`playerDrawCard`, `playCard`, `endTurn`) to the UI layer (`GameplayController.js`).
    *   Initializes the game (`startGame`).

## 6. UI (`js/game/UIManager.js`, `js/components/Gameplay.js`, `js/components/GameplayController.js`, `js/components/GameplayRenderer.js`)

Handles rendering and interactions.

*   **`UIManager` Class:**
    *   Manages DOM elements, animations, toasts, and card element registration/lookup (`cardElements` Map).
    *   Provides methods for animating actions (`animateAttack`, `animateCardDestroyed`, etc.) and updating specific UI parts (`updatePlayerResources`, `updateCardStats`).
    *   Contains `delay` utility.
    *   Holds references to `gameplayUpdater` and `updateGameControls` (callbacks set by `Gameplay.js`).
*   **`Gameplay` Class:** (`js/components/Gameplay.js`)
    *   Initializes `GameEngine`, `UIManager`, `GameplayController`, `GameplayRenderer`.
    *   Connects `UIManager` callbacks.
    *   `initialize()`: Starts the game engine and performs initial UI update.
    *   `updateUI()`: Main rendering orchestrator, gets state from `GameEngine`, calls `Renderer` and `Controller` methods. Handles game over display logic.
*   **`GameplayController` Class:** (`js/components/GameplayController.js`)
    *   Handles user interactions (button clicks, hand card clicks).
    *   Connects UI events to `GameEngine` methods.
    *   `updateGameControls()`: Enables/disables UI elements based on game state.
*   **`GameplayRenderer` Class:** (`js/components/GameplayRenderer.js`)
    *   `renderBoard()`, `renderHand()`: Efficiently update card elements in specific containers using `UIManager.cardElements`, reusing/moving/creating DOM elements as needed. Adds click listeners to hand cards via the `GameplayController`.
    *   `updateCardElement()`: Updates individual card visuals (stats, status effects, playability).