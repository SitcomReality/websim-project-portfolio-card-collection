import { CONFIG } from '../config/constants.js';
import { OpponentAI } from './OpponentAI.js';
import { applyEndOfTurnEffects, applyOnPlayEffects, applyAuraEffects } from './mechanics/abilities.js';

export class Opponent {
    constructor(deckManager, uiManager, gameEngine) {
        this.deckManager = deckManager;
        this.uiManager = uiManager;
        this.gameEngine = gameEngine;
        this.opponentAI = new OpponentAI(this.gameEngine, this.uiManager);

        this.deck = [];
        this.hand = [];
        this.board = [];
        this.discardPile = [];
        // Initial maxPatience starts at the starting patience value
        this.maxPatience = CONFIG.GAME.STARTING_PATIENCE;
        // Initial patience is filled to the starting max
        this.patience = this.maxPatience;
        this.fatigueCounter = 1;
    }

    initialize(projects) {
        this.deck = this.deckManager.createDeck(projects);
        this.deckManager.shuffleDeck(this.deck);
        this.hand = [];
        this.board = [];
        this.discardPile = [];
        // Reset maxPatience to the STARTING value
        this.maxPatience = CONFIG.GAME.STARTING_PATIENCE;
        // Fill current patience to the initial max
        this.patience = this.maxPatience;
        this.fatigueCounter = 1;
        this.drawStartingHand();
        console.log("Opponent initialized.");
    }

    drawStartingHand() {
         const startingHandSize = CONFIG.GAME.STARTING_HAND_SIZE || 4;
         for (let i = 0; i < startingHandSize; i++) {
             this.drawCard(true);
         }
         console.log(`Opponent starting hand drawn: ${this.hand.length} cards.`);
    }

    drawCard(isInitialDraw = false) {
        const drawnCard = this.deckManager.drawCard(this.hand, this.deck, this.discardPile, CONFIG.GAME.MAX_HAND_CARDS);
        if (drawnCard) {
            console.log(`Opponent drew a card (${drawnCard.instanceId}).`);
            return true;
        }

        if (this.hand.length >= CONFIG.GAME.MAX_HAND_CARDS) {
             console.log("Opponent hand full, card discarded.");
             return false;
        } else if (this.deck.length === 0 && this.discardPile.length === 0 && !isInitialDraw) {
             const damage = this.fatigueCounter++;
             console.log(`Opponent deck empty, would take ${damage} fatigue damage!`);
             // Opponent doesn't have sanity, so no actual damage applied.
             // But we can show a message.
             this.uiManager?.showToast("Opponent is out of cards!", "info");
             return false;
        } else if (this.deck.length === 0) {
             console.log("Opponent deck empty.");
             // Optionally show warning if discard pile is also empty and reshuffle isn't implemented
             if (this.discardPile.length === 0) {
                 this.uiManager?.showToast("Opponent deck empty!", "warning");
             } else {
                  // TODO: Implement reshuffling discard into deck when needed.
                  console.log("Opponent deck empty, discard pile has cards (reshuffle needed).");
             }
             return false;
        }
        return false;
    }

    startTurn() {
        // Increment max patience, capped at the game's max
        this.maxPatience = Math.min(this.maxPatience + 1, CONFIG.GAME.MAX_PATIENCE);
        // Fill current patience to the new max
        this.patience = this.maxPatience;
        console.log(`Opponent Turn Start. Max Patience increased to ${this.maxPatience}. Patience refilled to ${this.patience}.`);

        this.drawCard(); // Draw a card at the start of the turn
        this.resetTurnState();
        // UI update will happen via TurnManager or GameplayUpdater
    }

    async performTurnActions() {
        // Delegate the decision making and action execution to the AI.
        // The AI will call back to `this.playCard` if it decides to play something.
        await this.opponentAI.executeTurn();
    }

    /**
     * Attempts to play a card from the opponent's hand. Handles validation, state changes, and effect triggers.
     * @param {string} cardInstanceId - The Instance ID of the card to play.
     * @returns {Promise<boolean>} True if the card was successfully played, false otherwise.
     */
    async playCard(cardInstanceId) {
         const cardIndex = this.hand.findIndex(c => c.instanceId === cardInstanceId);
         if (cardIndex === -1) {
             console.error(`Opponent card with Instance ID ${cardInstanceId} not found in hand.`);
             return false; // Card not found
         }

         const cardToPlay = this.hand[cardIndex];
         const playerBoard = this.gameEngine.getPlayerState().board; // Get current player board state

         // --- Validation ---
         if (!cardToPlay.canBePlayed(this.patience)) {
             console.warn(`Opponent tried to play ${cardToPlay.project.title} but lacked patience (${cardToPlay.cost} > ${this.patience}).`);
             return false; // Not enough patience
         }
         if (this.board.length >= CONFIG.GAME.MAX_BOARD_CARDS) {
             console.warn(`Opponent tried to play ${cardToPlay.project.title} but board is full.`);
             return false; // Board full
         }

         // --- State Update ---
         const playedCard = this.hand.splice(cardIndex, 1)[0]; // Remove from hand
         this.patience -= playedCard.cost; // Deduct cost
         this.board.push(playedCard); // Add to board
         playedCard.canAttack = false; // Card played this turn cannot attack immediately (relevant if it had Rush/Charge later)

         console.log(`Opponent played ${playedCard.project.title}. Patience left: ${this.patience}`);

         // --- UI and Effects ---
         // Animate the card being played *before* applying effects for visual flow
         await this.uiManager?.animateOpponentPlayCard?.(playedCard);

         // Update the UI to show the card on the board *before* effects resolve
         this.uiManager?.gameplayUpdater?.();
         await this.uiManager?.delay(100); // Small delay before effects visually trigger

         // Apply OnPlay effects (needs both boards, game state, etc.)
         // The 'isPlayerPlaying' flag is false here
         await applyOnPlayEffects(
             playedCard,
             this.board, // Friendly board (Opponent's)
             playerBoard, // Enemy board (Player's)
             this.gameEngine.gameState, // Pass the game state
             false, // isPlayerPlaying = false
             this.uiManager,
             this.gameEngine // Pass the engine reference
         );
         console.log(`Opponent finished OnPlay effects for ${playedCard.project.title}.`);
         // Update UI again after OnPlay effects might have changed stats/board state
         this.uiManager?.gameplayUpdater?.();
         await this.uiManager?.delay(150); // Pause after OnPlay

         // Re-apply Aura effects for both boards after a card enters play
         console.log(`Opponent re-applying auras after playing ${playedCard.project.title}.`);
         applyAuraEffects(this.board, this.uiManager); // Apply auras to opponent's board
         applyAuraEffects(playerBoard, this.uiManager); // Apply auras to player's board

         // Final UI update after auras are applied
         this.uiManager?.gameplayUpdater?.();

         return true; // Card played successfully
     }

    async triggerEndOfTurnEffects() {
        const playerBoard = this.gameEngine.getPlayerState().board;
        await applyEndOfTurnEffects(this.board, playerBoard, this.gameEngine, this.uiManager);
        // Cleanup after effects will be handled by TurnManager
    }

    resetTurnState() {
        // Allow cards on the board to attack again next turn
        this.board.forEach(card => card.resetTurn());
    }

    // Restore Patience (e.g., from card effects)
    restorePatience(amount) {
        if (amount <= 0) return;
        this.patience = Math.min(this.patience + amount, this.maxPatience);
        console.log(`Opponent restored ${amount} patience. Patience: ${this.patience}/${this.maxPatience}`);
        // UI update handled centrally if needed
    }

    // --- Getters for state (read-only access for AI/Engine) ---
    getHand() { return [...this.hand]; } // Return a shallow copy
    getBoard() { return [...this.board]; } // Return a shallow copy
    getPatience() { return this.patience; }
    getMaxPatience() { return this.maxPatience; }
}