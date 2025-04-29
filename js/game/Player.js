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
        for (let i = 0; i < CONFIG.GAME.STARTING_HAND_SIZE; i++) {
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
        if (this.deck.length === 0 && this.discardPile.length === 0) { 
             console.log("Player deck empty, taking fatigue damage!");
             // Implement fatigue damage logic (e.g., increase damage each time)
             // this.takeDamage(fatigueCounter++);
             // this.uiManager?.showToast("Fatigue damage!", "error");
        } else if (this.hand.length >= CONFIG.GAME.MAX_HAND_CARDS) {
            this.uiManager?.showToast("Hand is full!", "warning");
        } else {
             console.log("Deck empty, but discard pile has cards. Reshuffling not implemented yet.");
             this.uiManager?.showToast("Deck is empty!", "warning");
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
        console.log(`Player played ${playedCard.project.title}. Patience left: ${this.patience}`);

        this.board.push(playedCard);
        playedCard.canAttack = false; 

        applyOnPlayEffects(playedCard, this.board, opponent.board, gameState, true, this.uiManager, this.gameEngine);

        applyAuraEffects(this.board, this.uiManager);
        applyAuraEffects(opponent.board, this.uiManager);

        return true;
    }

    startTurn() {
        this.maxPatience = Math.min(this.maxPatience + CONFIG.GAME.PATIENCE_PER_TURN, CONFIG.GAME.MAX_PATIENCE);
        this.patience = this.maxPatience; 
        console.log(`Player Turn Start. Patience: ${this.patience}/${this.maxPatience}`);

        this.drawCard(); 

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