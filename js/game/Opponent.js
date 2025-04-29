import { CONFIG } from '../config/constants.js';
import { OpponentAI } from './OpponentAI.js'; 
import { applyEndOfTurnEffects } from './mechanics/abilities.js';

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
        this.patience = CONFIG.GAME.STARTING_PATIENCE;
        this.maxPatience = CONFIG.GAME.STARTING_PATIENCE;
        this.fatigueCounter = 1; // Opponent fatigue (currently just logged)
    }

    initialize(projects) {
        this.deck = this.deckManager.createDeck(projects);
        this.deckManager.shuffleDeck(this.deck);
        this.hand = [];
        this.board = [];
        this.discardPile = [];
        this.patience = CONFIG.GAME.STARTING_PATIENCE;
        this.maxPatience = CONFIG.GAME.STARTING_PATIENCE;
        this.fatigueCounter = 1; // Reset fatigue counter
        this.drawStartingHand();
        console.log("Opponent initialized.");
    }

    drawStartingHand() {
         // Use the constant from CONFIG if it exists, otherwise default to 4
         const startingHandSize = CONFIG.GAME.STARTING_HAND_SIZE || 4;
         for (let i = 0; i < startingHandSize; i++) {
             this.drawCard(true); // Don't count fatigue during initial draw
         }
         console.log(`Opponent starting hand drawn: ${this.hand.length} cards.`);
    }

    drawCard(isInitialDraw = false) { // Add flag
        // Opponent has a larger effective hand size to prevent discarding valuable cards? Maybe not needed.
        const drawnCard = this.deckManager.drawCard(this.hand, this.deck, this.discardPile, CONFIG.GAME.MAX_HAND_CARDS);
        if (drawnCard) {
            console.log("Opponent drew a card.");
            return true;
        }

        // Handle conditions where no card was added
        if (this.hand.length >= CONFIG.GAME.MAX_HAND_CARDS) {
             console.log("Opponent hand full, card discarded.");
             return false;
        } else if (this.deck.length === 0 && this.discardPile.length === 0 && !isInitialDraw) {
             // Opponent fatigue (no sanity, so just log for now)
             const damage = this.fatigueCounter++;
             console.log(`Opponent deck empty, would take ${damage} fatigue damage!`);
             this.uiManager?.showToast("Opponent is out of cards!", "info");
             return false;
        } else if (this.deck.length === 0) {
             console.log("Opponent deck empty.");
             return false;
        }
        return false;
    }

    startTurn() {
        this.maxPatience = Math.min(this.maxPatience + CONFIG.GAME.PATIENCE_PER_TURN, CONFIG.GAME.MAX_PATIENCE);
        this.patience = this.maxPatience;
        console.log(`Opponent Turn Start. Patience: ${this.patience}/${this.maxPatience}`);
        this.drawCard(); // Fatigue check handled inside drawCard
        this.resetTurnState();
    }

    async performTurnActions() {
        await this.opponentAI.executeTurn();
    }

    async triggerEndOfTurnEffects() {
        const playerBoard = this.gameEngine.getPlayerState().board;
        await applyEndOfTurnEffects(this.board, playerBoard, this.gameEngine, this.uiManager);
    }

    resetTurnState() {
        this.board.forEach(card => card.resetTurn());
    }

    restorePatience(amount) {
        if (amount <= 0) return;
        this.patience = Math.min(this.patience + amount, this.maxPatience);
        console.log(`Opponent restored ${amount} patience. Patience: ${this.patience}/${this.maxPatience}`);
    }

    getHand() { return [...this.hand]; }
    getBoard() { return [...this.board]; }
    getPatience() { return this.patience; }
    getMaxPatience() { return this.maxPatience; }
}