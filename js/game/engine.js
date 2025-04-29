import { CONFIG } from '../config/constants.js';
import { GameState } from './GameState.js';
import { DeckManager } from './DeckManager.js';
import { Player } from './Player.js';
import { Opponent } from './Opponent.js';
import { TurnManager } from './TurnManager.js';
import { CombatResolver } from './mechanics/combat.js'; // Import actual combat resolver
import { OpponentAI } from './OpponentAI.js'; // Opponent AI is now separate

export class GameEngine {
    constructor(projects, uiManager) {
        this.allProjects = projects.filter(p => p.category);
        this.uiManager = uiManager;
        this.CONFIG = CONFIG; // Make config accessible within engine instance if needed

        if (!this.uiManager) {
            console.warn("GameEngine created without a UIManager. UI updates and animations will be disabled.");
            // Create a dummy UIManager to prevent errors
            this.uiManager = {
                updatePlayerResources: () => {},
                updateBoard: () => {},
                registerCardElement: () => {},
                unregisterCardElement: () => {},
                getCardElement: () => null,
                animateAttack: async () => {},
                animateCardDestroyed: async () => {},
                animateDirectAttack: async () => {},
                animateOpponentPlayCard: async () => {},
                animateCardCannotPlay: () => {},
                updateCardStats: () => {},
                showToast: (msg) => console.log("TOAST (Dummy UI):", msg),
                showCombatStart: () => console.log("UI (Dummy): Combat Start"),
                showCombatEnd: () => console.log("UI (Dummy): Combat End"),
                showGameOver: (winner) => console.log(`UI (Dummy): Game Over! Winner: ${winner}`),
                delay: async (ms) => new Promise(resolve => setTimeout(resolve, ms)),
                updateUI: () => console.log("Dummy UI Update Called"), // Add dummy updateUI
                updateGameControls: () => console.log("Dummy Update Game Controls Called"),
                cardElements: new Map()
            };
        }

        this.gameState = new GameState();
        this.deckManager = new DeckManager();
        this.player = new Player(this.deckManager, this.uiManager);
        // Pass 'this' (the engine instance) to Opponent so it can pass it to OpponentAI
        this.opponent = new Opponent(this.deckManager, this.uiManager, this);

        // Pass the *actual* CombatResolver to TurnManager
        this.combatResolver = new CombatResolver(this, this.uiManager); // Pass gameEngine instance
        this.turnManager = new TurnManager(this.gameState, this.player, this.opponent, this.uiManager, this.combatResolver); // Pass resolver


        // Give components references to the engine for broader actions if needed
        // TurnManager already gets refs in constructor
        this.player.gameEngine = this; // Player might need engine context for complex effects later

    }

    startGame() {
        console.log("GameEngine: Initializing new game...");
        this.gameState.reset();
        this.player.initialize(this.allProjects);
        this.opponent.initialize(this.allProjects);
        this.turnManager.startGame();

        // Initial UI Update should be handled by the component managing the engine (Gameplay.js)
        console.log("GameEngine: Game ready.");
    }

    playerDrawCard() {
        if (!this.gameState.isPlayerCurrentTurn() || this.gameState.isGameOver()) return false;
        const drew = this.player.drawCard();
        if (drew) {
             // UI update should be triggered by the caller (Gameplay.js)
             return true;
        }
        return false;
    }

    playCard(cardId) {
        if (!this.gameState.isPlayerCurrentTurn() || this.gameState.isGameOver()) return false;
        // Pass opponent reference for potential targeting in effects
        const played = this.player.playCard(cardId, this.gameState, this.opponent);
        if (played) {
            // UI update should be triggered by the caller (Gameplay.js) after successful play
             return true;
        }
         return false;
    }

    endTurn() {
        if (!this.gameState.isPlayerCurrentTurn() || this.gameState.isGameOver()) return;
        // TurnManager now handles the async flow including opponent turn and combat
        this.turnManager.playerEndTurn().then(() => {
             // Update UI after the entire turn sequence (opponent + combat) is complete
             // TurnManager calls uiManager.updateUI and uiManager.updateGameControls internally now
             console.log("Async turn sequence completed via TurnManager.");
        }).catch(error => {
            console.error("Error during turn sequence:", error);
            // Handle potential errors during the turn
        });
    }

    // --- State Getters ---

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
            hand: this.player.getHand(), // Get shallow copies
            board: this.player.getBoard(), // Get shallow copies
            deckCount: this.player.deck.length,
            discardCount: this.player.discardPile.length,
        };
    }

    getOpponentState() {
        // Opponent's hand content is usually hidden, return count instead.
        // Return board content as it's visible.
        return {
            patience: this.opponent.getPatience(),
            maxPatience: this.opponent.getMaxPatience(),
            handCount: this.opponent.hand.length, // Use hand count
            // hand: [], // Don't expose opponent's hand cards
            board: this.opponent.getBoard(), // Expose opponent's board (shallow copy)
            deckCount: this.opponent.deck.length,
            discardCount: this.opponent.discardPile.length,
        };
    }

    // Allow external access to check if it's the player's turn
    isPlayerTurn() {
        return this.gameState.isPlayerCurrentTurn();
    }

     // Allow external access to check if game is over
    isGameOver() {
        return this.gameState.isGameOver();
    }
}