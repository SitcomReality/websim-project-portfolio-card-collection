import { CONFIG } from '../config/constants.js';
import { GameState } from './GameState.js';
import { DeckManager } from './DeckManager.js';
import { Player } from './Player.js';
import { Opponent } from './Opponent.js';
import { TurnManager } from './TurnManager.js';

export class GameEngine {
    constructor(projects, uiManager) { 
        this.allProjects = projects.filter(p => p.category); 
        this.uiManager = uiManager; 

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
            };
        }

        this.gameState = new GameState();
        this.deckManager = new DeckManager();
        this.player = new Player(this.deckManager, this.uiManager);
        this.opponent = new Opponent(this.deckManager, this.uiManager);
        this.turnManager = new TurnManager(this.gameState, this.player, this.opponent, this.uiManager);

        this.turnManager.gameEngine = this;
        this.player.gameEngine = this;
        this.opponent.gameEngine = this;

    }

    startGame() {
        console.log("GameEngine: Initializing new game...");
        this.gameState.reset();
        this.player.initialize(this.allProjects);
        this.opponent.initialize(this.allProjects);
        this.turnManager.startGame(); 

        console.log("GameEngine: Game ready.");
    }

    playerDrawCard() {
        if (!this.gameState.isPlayerCurrentTurn() || this.gameState.isGameOver()) return false;
        return this.player.drawCard();
    }

    playCard(cardId) {
        if (!this.gameState.isPlayerCurrentTurn() || this.gameState.isGameOver()) return false;
        return this.player.playCard(cardId, this.getOpponentState().board);
    }

    endTurn() {
        if (!this.gameState.isPlayerCurrentTurn() || this.gameState.isGameOver()) return;
        this.turnManager.playerEndTurn();
    }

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
            hand: this.opponent.getHand
        };
    }
}