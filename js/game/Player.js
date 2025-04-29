import { CONFIG } from '../config/constants.js';
import { applyOnPlayEffects, applyAuraEffects, applyEndOfTurnEffects } from './mechanics/abilities.js';

export class Player {
    constructor(deckManager, uiManager) {
        this.deckManager = deckManager;
        this.uiManager = uiManager;
        this.gameEngine = null;

        this.deck = [];
        this.hand = [];
        this.board = [];
        this.discardPile = [];
        this.sanity = CONFIG.GAME.STARTING_SANITY;
        // Initial maxPatience starts at the starting patience value
        this.maxPatience = CONFIG.GAME.STARTING_PATIENCE;
        // Initial patience is filled to the starting max
        this.patience = this.maxPatience;
        this.score = 0;
        this.fatigueCounter = 1; // Start fatigue at 1
    }

    initialize(projects) {
        this.deck = this.deckManager.createDeck(projects);
        this.deckManager.shuffleDeck(this.deck);
        this.hand = [];
        this.board = [];
        this.discardPile = [];
        this.sanity = CONFIG.GAME.STARTING_SANITY;
        // Reset maxPatience to the STARTING value
        this.maxPatience = CONFIG.GAME.STARTING_PATIENCE;
        // Fill current patience to the initial max
        this.patience = this.maxPatience;
        this.score = 0;
        this.fatigueCounter = 1; // Reset fatigue counter on init
        this.drawStartingHand();
    }

    drawStartingHand() {
        // Use the constant from CONFIG if it exists, otherwise default to 4
        const startingHandSize = CONFIG.GAME.STARTING_HAND_SIZE || 4;
        for (let i = 0; i < startingHandSize; i++) {
            this.drawCard(true); // Don't count fatigue during initial draw
        }
        console.log(`Player starting hand drawn: ${this.hand.length} cards.`);
    }

    drawCard(isInitialDraw = false) { // Add flag to prevent fatigue on initial draw
        const drawnCard = this.deckManager.drawCard(this.hand, this.deck, this.discardPile, CONFIG.GAME.MAX_HAND_CARDS);
        if (drawnCard) {
            console.log(`Player drew: ${drawnCard.project.title} (${drawnCard.instanceId})`);
            return true;
        }

        // Handle conditions where no card was added to hand
        if (this.hand.length >= CONFIG.GAME.MAX_HAND_CARDS) {
            // Hand was full, card was automatically discarded by DeckManager
            this.uiManager?.showToast("Hand is full!", "warning");
            return false; // No card added to hand
        } else if (this.deck.length === 0 && this.discardPile.length === 0 && !isInitialDraw) {
             // Deck and discard are empty, apply fatigue damage
             const damage = this.fatigueCounter++;
             console.log(`Player deck empty, taking ${damage} fatigue damage!`);
             this.takeDamage(damage);
             this.uiManager?.showToast(`Fatigue! Took ${damage} damage.`, "error");
             // Update UI immediately after fatigue damage
             if (this.uiManager?.updatePlayerResources) {
                 this.uiManager.updatePlayerResources(this.sanity, this.patience, this.maxPatience, this.score);
             }
             return false; // No card drawn
        } else if (this.deck.length === 0) {
             // Deck is empty, but discard might have cards (reshuffling not implemented)
             console.log("Deck empty, cannot draw.");
             this.uiManager?.showToast("Deck is empty!", "warning");
             return false; // No card drawn
        }
        return false; // Should not be reached, but safety net
    }

    playCard(cardInstanceId, gameState, opponent) {
        const cardIndex = this.hand.findIndex(c => c.instanceId === cardInstanceId);
        if (cardIndex === -1) {
            console.error(`Player card with Instance ID ${cardInstanceId} not found in hand.`);
            this.uiManager?.showToast("Error: Card not found in hand!", "error");
            return false;
        }

        const cardToPlay = this.hand[cardIndex];

        if (!cardToPlay.canBePlayed(this.patience)) {
            console.log(`Cannot play ${cardToPlay.project.title}, costs ${cardToPlay.cost}, have ${this.patience} Patience.`);
            this.uiManager?.animateCardCannotPlay(cardToPlay.instanceId); // Use instanceId for animation
            this.uiManager?.showToast(`Not enough Patience (${cardToPlay.cost} required)`, "warning");
            return false;
        }

        if (this.board.length >= CONFIG.GAME.MAX_BOARD_CARDS) {
            console.log("Player board is full, cannot play more cards.");
            this.uiManager?.showToast("Board is full!", "warning");
            return false;
        }

        const playedCard = this.hand.splice(cardIndex, 1)[0];

        this.patience -= playedCard.cost;
        console.log(`Player played ${playedCard.project.title} (${playedCard.instanceId}). Patience left: ${this.patience}`);

        this.board.push(playedCard);
        playedCard.canAttack = false;

        // Pass playerBoard, opponentBoard, gameState, isPlayerPlaying=true, uiManager, gameEngine
        applyOnPlayEffects(playedCard, this.board, opponent.getBoard(), gameState, true, this.uiManager, this.gameEngine);

        applyAuraEffects(this.board, this.uiManager);
        applyAuraEffects(opponent.getBoard(), this.uiManager);

        return true;
    }

    startTurn() {
        // Increment max patience, capped at the game's max
        this.maxPatience = Math.min(this.maxPatience + 1, CONFIG.GAME.MAX_PATIENCE);
        // Fill current patience to the new max
        this.patience = this.maxPatience;
        console.log(`Player Turn Start. Max Patience increased to ${this.maxPatience}. Patience refilled to ${this.patience}.`);

        this.drawCard(); // Fatigue check is handled inside drawCard

        this.resetTurnState();
    }

    async triggerEndOfTurnEffects() {
        const opponentBoard = this.gameEngine.getOpponentState().board;
        await applyEndOfTurnEffects(this.board, opponentBoard, this.gameEngine, this.uiManager);
    }

    resetTurnState() {
        this.board.forEach(card => card.resetTurn());
    }

    takeDamage(amount) {
        if (amount <= 0) return false;
        this.sanity -= amount;
        console.log(`Player took ${amount} damage. Sanity left: ${this.sanity}`);
        return this.isDefeated();
    }

    healSanity(amount) {
        if (amount <= 0) return;
        this.sanity = Math.min(this.sanity + amount, CONFIG.GAME.STARTING_SANITY);
        console.log(`Player healed ${amount} sanity. Sanity: ${this.sanity}`);
    }

    restorePatience(amount) {
        if (amount <= 0) return;
        this.patience = Math.min(this.patience + amount, this.maxPatience);
        console.log(`Player restored ${amount} patience. Patience: ${this.patience}/${this.maxPatience}`);
    }

    addScore(amount) {
        if (amount <= 0) return;
        this.score += amount;
        console.log(`Player scored ${amount} points. Total score: ${this.score}`);
    }

    isDefeated() {
        return this.sanity <= 0;
    }

    getHand() { return [...this.hand]; }
    getBoard() { return [...this.board]; }
    getSanity() { return this.sanity; }
    getPatience() { return this.patience; }
    getMaxPatience() { return this.maxPatience; }
    getScore() { return this.score; }
}