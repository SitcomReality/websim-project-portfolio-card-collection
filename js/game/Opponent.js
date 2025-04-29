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
    }

    initialize(projects) {
        this.deck = this.deckManager.createDeck(projects);
        this.deckManager.shuffleDeck(this.deck);
        this.hand = [];
        this.board = [];
        this.discardPile = [];
        this.patience = CONFIG.GAME.STARTING_PATIENCE;
        this.maxPatience = CONFIG.GAME.STARTING_PATIENCE;
        this.drawStartingHand();
        console.log("Opponent initialized.");
    }

    drawStartingHand() {
        for (let i = 0; i < CONFIG.GAME.STARTING_HAND_SIZE; i++) {
            this.drawCard();
        }
         console.log(`Opponent starting hand drawn: ${this.hand.length} cards.`);
    }

    drawCard() {
        const drawnCard = this.deckManager.drawCard(this.hand, this.deck, this.discardPile, CONFIG.GAME.MAX_HAND_CARDS * 2); 
        if (drawnCard) {
            console.log("Opponent drew a card.");
            return true;
        }
        if (this.deck.length === 0 && this.discardPile.length === 0) {
            console.log("Opponent deck empty.");
        }
        return false;
    }

    startTurn() {
        this.maxPatience = Math.min(this.maxPatience + CONFIG.GAME.PATIENCE_PER_TURN, CONFIG.GAME.MAX_PATIENCE);
        this.patience = this.maxPatience;
        console.log(`Opponent Turn Start. Patience: ${this.patience}/${this.maxPatience}`);
        this.drawCard(); 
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