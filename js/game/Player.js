import { CONFIG } from '../config/constants.js';
import { applyOnPlayEffects, applyAuraEffects, applyOnDeathEffects } from './mechanics/abilities.js';

export class Player {
    constructor(deckManager, uiManager) {
        this.deckManager = deckManager;
        this.uiManager = uiManager; 

        this.deck = [];
        this.hand = [];
        this.board = [];
        this.discardPile = [];
        this.sanity = CONFIG.GAME.STARTING_SANITY;
        this.patience = CONFIG.GAME.STARTING_PATIENCE;
        this.maxPatience = CONFIG.GAME.STARTING_PATIENCE;
        this.score = 0;
    }

    initialize(projects) {
        this.deck = this.deckManager.createDeck(projects);
        this.deckManager.shuffleDeck(this.deck);
        this.hand = [];
        this.board = [];
        this.discardPile = [];
        this.sanity = CONFIG.GAME.STARTING_SANITY;
        this.patience = CONFIG.GAME.STARTING_PATIENCE;
        this.maxPatience = CONFIG.GAME.STARTING_PATIENCE;
        this.score = 0;
        this.drawStartingHand();
    }

    drawStartingHand() {
        for (let i = 0; i < 3; i++) {
            this.drawCard();
        }
        console.log(`Player starting hand drawn: ${this.hand.length} cards.`);
    }

    drawCard() {
        const drawnCard = this.deckManager.drawCard(this.hand, this.deck, this.discardPile, CONFIG.GAME.MAX_HAND_CARDS);
        if (drawnCard) {
            console.log(`Player drew: ${drawnCard.project.title}`);
            return true;
        }
        return false;
    }

    playCard(cardId, gameState, opponent) { 
        const cardIndex = this.hand.findIndex(c => c.id === cardId);
        if (cardIndex === -1) {
            console.error(`Player card with ID ${cardId} not found in hand.`);
            return false;
        }

        const cardToPlay = this.hand[cardIndex];

        if (!cardToPlay.canBePlayed(this.patience)) {
            console.log(`Cannot play ${cardToPlay.project.title}, costs ${cardToPlay.cost}, have ${this.patience} Patience.`);
            this.uiManager?.animateCardCannotPlay(cardToPlay.id); 
            return false;
        }

        if (this.board.length >= CONFIG.GAME.MAX_BOARD_CARDS) {
            console.log("Player board is full, cannot play more cards.");
            this.uiManager?.showToast("Board is full!"); 
            return false;
        }

        const playedCard = this.hand.splice(cardIndex, 1)[0];

        this.patience -= playedCard.cost;
        console.log(`Player played ${playedCard.project.title}. Patience left: ${this.patience}`);

        this.board.push(playedCard);
        playedCard.canAttack = false; 

        applyOnPlayEffects(playedCard, this.board, opponent.board, gameState, true); 

        applyAuraEffects(this.board);
        applyAuraEffects(opponent.board);

        return true; 
    }

    startTurn() {
        this.maxPatience = Math.min(this.maxPatience + CONFIG.GAME.PATIENCE_PER_TURN, CONFIG.GAME.MAX_PATIENCE);
        this.patience = this.maxPatience;
        console.log(`Player Patience: ${this.patience}/${this.maxPatience}`);

        this.drawCard(); 

        this.resetTurnState();
    }

    resetTurnState() {
        this.board.forEach(card => card.resetTurn());
    }

    takeDamage(amount) {
        if (amount <= 0) return false; 
        this.sanity -= amount;
        console.log(`Player took ${amount} damage. Sanity left: ${this.sanity}`);
        return this.sanity <= 0; 
    }

    healSanity(amount) {
        if (amount <= 0) return;
        this.sanity = Math.min(this.sanity + amount, CONFIG.GAME.STARTING_SANITY);
        console.log(`Player healed ${amount} sanity. Sanity: ${this.sanity}`);
    }

    addScore(amount) {
        if (amount <= 0) return;
        this.score += amount;
        console.log(`Player scored ${amount} points. Total score: ${this.score}`);
    }

    getHand() { return [...this.hand]; }
    getBoard() { return [...this.board]; }
    getSanity() { return this.sanity; }
    getPatience() { return this.patience; }
    getMaxPatience() { return this.maxPatience; }
    getScore() { return this.score; }
}