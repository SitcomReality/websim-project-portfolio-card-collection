import { CONFIG } from '../config/constants.js';
import { applyOnPlayEffects, applyAuraEffects } from './mechanics/abilities.js';

export class Opponent {
    constructor(deckManager, uiManager) {
        this.deckManager = deckManager;
        this.uiManager = uiManager; 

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
        for (let i = 0; i < 3; i++) {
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

    async performTurnActions(gameState, player, combatResolver) { 
        console.log("Opponent AI thinking...");
        await this.uiManager?.delay(500); 

        let playedCardThisTurn = false;
        let potentialPlays = this.hand
            .filter(card => card.canBePlayed(this.patience) && this.board.length < CONFIG.GAME.MAX_BOARD_CARDS)
            .sort((a, b) => a.cost - b.cost); 

        while (potentialPlays.length > 0) {
            const cardToPlay = potentialPlays[0]; 

            if (cardToPlay.canBePlayed(this.patience) && this.board.length < CONFIG.GAME.MAX_BOARD_CARDS) {
                console.log(`Opponent plays ${cardToPlay.project.title} (Cost: ${cardToPlay.cost})`);

                const cardIndex = this.hand.findIndex(c => c.id === cardToPlay.id);
                const playedCard = this.hand.splice(cardIndex, 1)[0];
                this.board.push(playedCard);
                playedCard.canAttack = false; 

                this.patience -= playedCard.cost;

                await this.uiManager?.animateOpponentPlayCard(playedCard);

                applyOnPlayEffects(playedCard, this.board, player.board, gameState, false); 

                applyAuraEffects(this.board);
                applyAuraEffects(player.board);

                playedCardThisTurn = true;

                potentialPlays = this.hand
                    .filter(card => card.canBePlayed(this.patience) && this.board.length < CONFIG.GAME.MAX_BOARD_CARDS)
                    .sort((a, b) => a.cost - b.cost);

                await this.uiManager?.delay(500); 

            } else {
                break; 
            }
        }

        if (!playedCardThisTurn) {
            console.log("Opponent couldn't play any cards.");
        }
        await this.uiManager?.delay(500); 

        console.log("--- Opponent Turn End (AI Actions Complete) ---");
    }

    getHand() { return [...this.hand]; }
    getBoard() { return [...this.board]; }
    getPatience() { return this.patience; }
    getMaxPatience() { return this.maxPatience; }
}