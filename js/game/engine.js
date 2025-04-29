import { CONFIG } from '../config/constants.js';
import { GameState } from './GameState.js';
import { DeckManager } from './DeckManager.js';
import { Player } from './Player.js';
import { Opponent } from './Opponent.js';
import { TurnManager } from './TurnManager.js';

export class GameEngine {
    constructor(projects, uiManager = null) {
        this.allProjects = projects.filter(p => p.category); // Require category for stats
        this.uiManager = uiManager;

        // Instantiate Core Modules
        this.gameState = new GameState();
        this.deckManager = new DeckManager();
        this.player = new Player(this.deckManager, this.uiManager);
        this.opponent = new Opponent(this.deckManager, this.uiManager);
        this.turnManager = new TurnManager(this.gameState, this.player, this.opponent, this.uiManager);
    }

    startGame() {
        console.log("GameEngine: Initializing new game...");
        this.gameState.reset();
        this.player.initialize(this.allProjects);
        this.opponent.initialize(this.allProjects); // Opponent uses same projects for now
        this.turnManager.startGame(); // Starts the turn flow (player turn 1)

        console.log("GameEngine: Game ready.");
        // Initial UI update should be triggered by the caller (Gameplay.js)
        // by fetching state via getters after calling startGame()
    }

    // --- Player Actions (Delegated) ---

    playerDrawCard() {
        if (!this.gameState.isPlayerCurrentTurn() || this.gameState.isGameOver()) return false;
        return this.player.drawCard();
    }

    playCard(cardId) {
        if (!this.gameState.isPlayerCurrentTurn() || this.gameState.isGameOver()) return false;
        // Pass necessary context (gameState, opponent) for effects/auras
        return this.player.playCard(cardId, this.gameState, this.opponent);
    }

    endTurn() {
        if (!this.gameState.isPlayerCurrentTurn() || this.gameState.isGameOver()) return;
        this.turnManager.playerEndTurn();
    }

    // --- Game Over Handling ---

    // Game over is now primarily managed within TurnManager checking GameState
    // handleGameOver(playerWon) is now handled internally by TurnManager calling gameState.setGameOver

    // --- Getters for UI ---
    // Provide methods to get snapshots of state for the UI to render

    getGameState() {
        return {
            turn: this.gameState.getTurn(),
            isPlayerTurn: this.gameState.isPlayerCurrentTurn(),
            gameOver: this.gameState.isGameOver(),
            winner: this.gameState.winner,
        };
    }

    getPlayerState() {
        return {
            sanity: this.player.getSanity(),
            patience: this.player.getPatience(),
            maxPatience: this.player.getMaxPatience(),
            score: this.player.getScore(),
            hand: this.player.getHand(), // Returns copy
            board: this.player.getBoard(), // Returns copy
            deckCount: this.player.deck.length, // Example: UI might want deck count
            discardCount: this.player.discardPile.length,
        };
    }

    getOpponentState() {
        // Only return what the UI should know about the opponent
        return {
            patience: this.opponent.getPatience(),
            maxPatience: this.opponent.getMaxPatience(),
            handCount: this.opponent.hand.length, // Usually just the count
            board: this.opponent.getBoard(), // Returns copy
            deckCount: this.opponent.deck.length,
            discardCount: this.opponent.discardPile.length,
        };
    }

    // Convenience getters from GameState
    isGameOver() {
        return this.gameState.isGameOver();
    }

    isPlayerTurn() {
        return this.gameState.isPlayerCurrentTurn();
    }
}