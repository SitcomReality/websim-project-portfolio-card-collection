import { CONFIG } from '../config/constants.js';
import { GameState } from './GameState.js';
import { DeckManager } from './DeckManager.js';
import { Player } from './Player.js';
import { Opponent } from './Opponent.js';
import { TurnManager } from './TurnManager.js';
import { CombatResolver } from './mechanics/combat/CombatResolver.js';
import { OpponentAI } from './OpponentAI.js';

export class GameEngine {
    constructor(projects, uiManager) {
        this.allProjects = projects.filter(p => p.category);
        this.uiManager = uiManager;
        this.CONFIG = CONFIG; 
        this.gameHasStarted = false; 

        if (!this.uiManager) {
            console.warn("GameEngine created without a UIManager. UI updates and animations will be disabled.");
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
                updateUI: () => console.log("Dummy UI Update Called"), 
                updateGameControls: () => console.log("Dummy Update Game Controls Called"),
                cardElements: new Map()
            };
        }

        this.gameState = new GameState();
        this.deckManager = new DeckManager();
        this.player = new Player(this.deckManager, this.uiManager);
        this.opponent = new Opponent(this.deckManager, this.uiManager, this);

        this.combatResolver = new CombatResolver(this, this.uiManager); 
        this.turnManager = new TurnManager(this.gameState, this.player, this.opponent, this.uiManager, this.combatResolver, this);

        this.player.gameEngine = this; 

    }

    initializeNewGame() {
        console.log("GameEngine: Initializing new game state and players...");
        this.gameState.reset(); 
        this.player.initialize(this.allProjects); 
        this.opponent.initialize(this.allProjects); 
        this.gameHasStarted = false; 
        console.log("GameEngine: Initialization complete. Waiting for start command.");
    }

    async startFirstTurnSequence() {
        if (this.gameHasStarted) {
            console.warn("Game already started, cannot start first turn sequence again.");
            return;
        }
        console.log("GameEngine: Starting first turn sequence (Opponent goes first)...");
        this.gameHasStarted = true; 
        await this.turnManager.startInitialOpponentTurn();
        console.log("GameEngine: First turn sequence complete. Player turn should be active.");
    }

    playerDrawCard() {
        if (!this.gameState.isPlayerCurrentTurn() || this.gameState.isGameOver() || !this.gameHasStarted) return false;
        const drew = this.player.drawCard();
        if (drew) {
             return true;
        }
        return false;
    }

    playCard(cardId) {
        if (!this.gameState.isPlayerCurrentTurn() || this.gameState.isGameOver() || !this.gameHasStarted) return false;
        const played = this.player.playCard(cardId, this.gameState, this.opponent);
        if (played) {
             return true;
        }
         return false;
    }

    endTurn() {
        if (!this.gameState.isPlayerCurrentTurn() || this.gameState.isGameOver() || !this.gameHasStarted) return;
        this.turnManager.playerEndTurn().catch(error => {
            console.error("Error during turn sequence:", error);
        });
    }

    getGameState() {
        return {
            turn: this.gameState.getTurn(),
            isPlayerTurn: this.gameState.isPlayerCurrentTurn(),
            gameOver: this.gameState.isGameOver(),
            winner: this.gameState.winner,
            gameHasStarted: this.gameHasStarted, 
        };
    }

    getPlayerState() {
        return {
            sanity: this.player.getSanity(),
            patience: this.player.getPatience(),
            maxPatience: this.player.getMaxPatience(),
            score: this.player.getScore(),
            hand: this.player.getHand(), 
            board: this.player.getBoard(), 
            deckCount: this.player.deck.length,
            discardCount: this.player.discardPile.length,
        };
    }

    getOpponentState() {
        return {
            patience: this.opponent.getPatience(),
            maxPatience: this.opponent.getMaxPatience(),
            handCount: this.opponent.hand.length, 
            board: this.opponent.getBoard(), 
            deckCount: this.opponent.deck.length,
            discardCount: this.opponent.discardPile.length,
        };
    }

    isPlayerTurn() {
        return this.gameState.isPlayerCurrentTurn();
    }

    isGameOver() {
        return this.gameState.isGameOver();
    }

    hasGameStarted() {
        return this.gameHasStarted;
    }
}