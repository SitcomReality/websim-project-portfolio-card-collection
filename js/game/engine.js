import { CONFIG } from '../config/constants.js';
import { GameCard } from './GameCard.js';
import { applyCardEffects } from './mechanics/effects.js';

export class GameEngine {
    constructor(projects) {
        this.allProjects = projects.filter(p => p.gameAttributes);
        this.deck = [];
        this.hand = [];
        this.board = [];
        this.discardPile = [];
        
        this.sanity = CONFIG.GAME.STARTING_SANITY;
        this.patience = CONFIG.GAME.STARTING_PATIENCE;
        this.maxPatience = CONFIG.GAME.MAX_PATIENCE;
        this.turn = 1;
    }
    
    startGame() {
        // Reset game state
        this.sanity = CONFIG.GAME.STARTING_SANITY;
        this.patience = CONFIG.GAME.STARTING_PATIENCE;
        this.maxPatience = CONFIG.GAME.STARTING_PATIENCE;
        this.turn = 1;
        
        // Create and shuffle the deck
        this.createDeck();
        this.shuffleDeck();
        
        // Clear hand and board
        this.hand = [];
        this.board = [];
        this.discardPile = [];
        
        // Draw starting hand
        this.drawStartingHand();
    }
    
    createDeck() {
        // Create a deck from available projects
        this.deck = [];
        
        // For demo, we'll create multiple copies of each card to reach deck size
        const deckSize = CONFIG.GAME.STARTING_DECK_SIZE;
        while (this.deck.length < deckSize) {
            const availableProjects = [...this.allProjects];
            
            while (availableProjects.length > 0 && this.deck.length < deckSize) {
                const randomIndex = Math.floor(Math.random() * availableProjects.length);
                const project = availableProjects.splice(randomIndex, 1)[0];
                
                this.deck.push(new GameCard(project));
            }
        }
    }
    
    shuffleDeck() {
        // Fisher-Yates shuffle
        for (let i = this.deck.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [this.deck[i], this.deck[j]] = [this.deck[j], this.deck[i]];
        }
    }
    
    drawStartingHand() {
        // Draw starting hand (3 cards for demo)
        for (let i = 0; i < 3; i++) {
            this.drawCard();
        }
    }
    
    drawCard() {
        if (this.deck.length === 0) {
            // No cards left, take damage
            this.takeDamage(1);
            return false;
        }
        
        if (this.hand.length >= CONFIG.GAME.MAX_HAND_CARDS) {
            // Hand is full, discard the drawn card
            this.discardPile.push(this.deck.pop());
            return false;
        }
        
        // Draw a card and add to hand
        const card = this.deck.pop();
        this.hand.push(card);
        return true;
    }
    
    canPlayCard(card) {
        // Check if player has enough patience to play the card
        return card.cost <= this.patience && this.board.length < CONFIG.GAME.MAX_BOARD_CARDS;
    }
    
    playCard(card) {
        if (!this.canPlayCard(card)) {
            return false;
        }
        
        // Remove card from hand
        const cardIndex = this.hand.findIndex(c => c.id === card.id);
        if (cardIndex === -1) return false;
        
        const playedCard = this.hand.splice(cardIndex, 1)[0];
        
        // Spend patience
        this.patience -= playedCard.cost;
        
        // Place card on board
        this.board.push(playedCard);
        
        // Apply card's ability when played
        applyCardEffects(playedCard, this);
        
        return true;
    }
    
    endTurn() {
        // Increase turn counter
        this.turn++;
        
        // Refill patience
        this.maxPatience = Math.min(this.maxPatience + 1, CONFIG.GAME.MAX_PATIENCE);
        this.patience = this.maxPatience;
        
        // Draw a card
        this.drawCard();
        
        // Reset card attacks
        this.board.forEach(card => card.resetTurn());
        
        // Automatically encounter bugs (take damage) each turn
        this.takeDamage(1);
    }
    
    takeDamage(amount) {
        this.sanity -= amount;
        
        if (this.sanity <= 0) {
            // Game over
            this.handleGameOver();
        }
    }
    
    healSanity(amount) {
        this.sanity = Math.min(this.sanity + amount, CONFIG.GAME.STARTING_SANITY);
    }
    
    handleGameOver() {
        // For demo purposes, alert the player
        alert(`Game Over! You survived ${this.turn} turns.`);
        
        // Restart the game
        this.startGame();
    }
    
    getBoardCards() {
        return [...this.board];
    }
    
    getHandCards() {
        return [...this.hand];
    }
    
    getSanity() {
        return this.sanity;
    }
    
    getPatience() {
        return this.patience;
    }
    
    getMaxPatience() {
        return this.maxPatience;
    }
    
    getTurn() {
        return this.turn;
    }
}

