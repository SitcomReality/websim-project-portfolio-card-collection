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
        this.patience = CONFIG.GAME.STARTING_PATIENCE;
        this.maxPatience = CONFIG.GAME.STARTING_PATIENCE;
        this.fatigueCounter = 1; 
    }

    initialize(projects) {
        this.deck = this.deckManager.createDeck(projects);
        this.deckManager.shuffleDeck(this.deck);
        this.hand = [];
        this.board = [];
        this.discardPile = [];
        this.patience = CONFIG.GAME.STARTING_PATIENCE;
        this.maxPatience = CONFIG.GAME.STARTING_PATIENCE;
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
            console.log("Opponent drew a card.");
            return true;
        }

        if (this.hand.length >= CONFIG.GAME.MAX_HAND_CARDS) {
             console.log("Opponent hand full, card discarded.");
             return false;
        } else if (this.deck.length === 0 && this.discardPile.length === 0 && !isInitialDraw) {
             const damage = this.fatigueCounter++;
             console.log(`Opponent deck empty, would take ${damage} fatigue damage!`);
             this.uiManager?.showToast("Opponent is out of cards!", "info");
             return false;
        } else if (this.deck.length === 0) {
             console.log("Opponent deck empty.");
             this.uiManager?.showToast("Opponent deck empty!", "warning");
             return false;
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

    async playCard(cardId) {
         const cardIndex = this.hand.findIndex(c => c.id === cardId);
         if (cardIndex === -1) {
             console.error(`Opponent card with ID ${cardId} not found in hand.`);
             return false;
         }

         const cardToPlay = this.hand[cardIndex];
         const playerBoard = this.gameEngine.getPlayerState().board; 

         if (!cardToPlay.canBePlayed(this.patience)) {
             console.warn(`Opponent tried to play ${cardToPlay.project.title} but lacked patience (${cardToPlay.cost} > ${this.patience}).`);
             return false;
         }
         if (this.board.length >= CONFIG.GAME.MAX_BOARD_CARDS) {
             console.warn(`Opponent tried to play ${cardToPlay.project.title} but board is full.`);
             return false;
         }

         const playedCard = this.hand.splice(cardIndex, 1)[0];
         this.patience -= playedCard.cost;
         this.board.push(playedCard);
         playedCard.canAttack = false; 

         console.log(`Opponent played ${playedCard.project.title}. Patience left: ${this.patience}`);

         await this.uiManager?.animateOpponentPlayCard?.(playedCard);

         this.uiManager?.gameplayUpdater?.(); 

         await applyOnPlayEffects(
             playedCard,
             this.board, 
             playerBoard, 
             this.gameEngine.gameState, 
             false, 
             this.uiManager,
             this.gameEngine
         );
         console.log(`Opponent finished OnPlay effects for ${playedCard.project.title}.`);


         console.log(`Opponent re-applying auras after playing ${playedCard.project.title}.`);
         applyAuraEffects(this.board, this.uiManager);
         applyAuraEffects(playerBoard, this.uiManager);


         this.uiManager?.gameplayUpdater?.();

         return true; 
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