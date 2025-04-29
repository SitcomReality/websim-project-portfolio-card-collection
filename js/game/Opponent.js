import { CONFIG } from '../config/constants.js';
import { applyOnPlayEffects, applyAuraEffects } from './mechanics/abilities.js';
import { OpponentAI } from './OpponentAI.js'; 

export class Opponent {
    constructor(deckManager, uiManager, gameEngine) { 
        this.deckManager = deckManager;
        this.uiManager = uiManager;
        this.gameEngine = gameEngine; 
        this.ai = new OpponentAI(this.gameEngine, this.uiManager); 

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
    }

    drawStartingHand() {
        for (let i = 0; i < CONFIG.GAME.STARTING_HAND_SIZE; i++) { 
            this.drawCard();
        }
        console.log(`Opponent starting hand drawn: ${this.hand.length} cards.`);
    }

    drawCard() {
        const drawnCard = this.deckManager.drawCard(this.hand, this.deck, this.discardPile, CONFIG.GAME.MAX_HAND_CARDS);
        if (drawnCard) {
            console.log(`Opponent drew a card.`);
            return true;
        }
        return false;
    }

    startTurn() {
        this.maxPatience = Math.min(this.maxPatience + CONFIG.GAME.PATIENCE_PER_TURN, CONFIG.GAME.MAX_PATIENCE);
        this.patience = this.maxPatience;
        console.log(`Opponent Patience: ${this.patience}/${this.maxPatience}`);
        this.drawCard();
        this.resetTurnState();
    }

    resetTurnState() {
        this.board.forEach(card => card.resetTurn());
    }

    async performTurnActions() {
        await this.ai.executeTurn(); 
    }

    getHand() { return [...this.hand]; }
    getBoard() { return [...this.board]; }
    getPatience() { return this.patience; }
    getMaxPatience() { return this.maxPatience; }
    getDeck() { return [...this.deck]; } 
    getDiscardPile() { return [...this.discardPile]; } 
}