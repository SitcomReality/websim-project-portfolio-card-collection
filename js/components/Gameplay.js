import { GameEngine } from '../game/engine.js';
import { UIManager } from '../game/UIManager.js';
import { GameplayRenderer } from './GameplayRenderer.js';
import { GameplayController } from './GameplayController.js';

export class Gameplay {
    constructor(projects) {
        this.gameProjects = projects.filter(project => project.category);

        // DOM Element References (Fetch them once here)
        this.playerBoardElement = document.getElementById('player-board');
        this.opponentBoardElement = document.getElementById('opponent-side');
        this.playerHandElement = document.getElementById('player-hand');
        this.sanityValueElement = document.getElementById('sanity-value');
        this.patienceValueElement = document.getElementById('patience-value');
        this.patienceMaxElement = document.getElementById('patience-max');
        this.scoreValueElement = document.getElementById('score-value') || { textContent: '' }; // Handle missing score
        this.drawButton = document.getElementById('draw-card');
        this.endTurnButton = document.getElementById('end-turn');
        this.restartButton = document.getElementById('restart-game');

        // Validate essential elements
        if (!this.playerBoardElement || !this.opponentBoardElement || !this.playerHandElement ||
            !this.sanityValueElement || !this.patienceValueElement || !this.patienceMaxElement ||
            !this.drawButton || !this.endTurnButton || !this.restartButton) {
            console.error("Gameplay Initialization Error: One or more critical DOM elements are missing.");
            // Display an error to the user or prevent further initialization
            // You could potentially disable the Gameplay section entirely here.
            document.getElementById('gameplay-section').innerHTML = '<p style="color: red; text-align: center;">Error: Failed to load game components. Please check console.</p>';
            return; // Stop initialization
        }

        // Initialize Core Components
        this.uiManager = new UIManager();
        this.gameEngine = new GameEngine(this.gameProjects, this.uiManager);

        // Initialize Controller (needs engine, uiManager, buttons, interaction areas)
        this.gameplayController = new GameplayController(
            this.gameEngine,
            this.uiManager,
            this.drawButton,
            this.endTurnButton,
            this.restartButton,
            this.playerHandElement,
            this.playerBoardElement,
            this.opponentBoardElement
        );

        // Initialize Renderer (needs uiManager, board/hand elements, controller for click handler)
        this.gameplayRenderer = new GameplayRenderer(
            this.uiManager,
            this.playerBoardElement,
            this.opponentBoardElement,
            this.playerHandElement,
            this.gameplayController // Pass controller for click handler access
        );

        // Connect UIManager callbacks
        this.uiManager.gameplayUpdater = this.updateUI.bind(this);
        this.uiManager.updateGameControls = this.gameplayController.updateGameControls.bind(this.gameplayController);

        this.initialize();
    }

    initialize() {
        console.log("Gameplay: Initializing...");
        this.gameEngine.startGame();
        this.updateUI(); // Initial full UI sync
        console.log("Gameplay Initialized and UI Updated.");
    }

    restartGame() {
        // This is now handled by the GameplayController
        this.gameplayController.handleRestartGameClick();
    }

    // Central UI Update Function (Orchestrator)
    updateUI() {
        if (!this.gameEngine) {
            console.error("Cannot update UI: GameEngine not initialized.");
            return;
        }
        // Get latest states
        const gameState = this.gameEngine.getGameState();
        const playerState = this.gameEngine.getPlayerState();
        const opponentState = this.gameEngine.getOpponentState();

        console.log("Gameplay: Updating UI...", { gameState, playerState, opponentState });

        // Update player resources directly via UIManager
        this.uiManager.updatePlayerResources(
            playerState.sanity,
            playerState.patience,
            playerState.maxPatience,
            playerState.score
        );

        // Delegate rendering to the Renderer
        this.gameplayRenderer.renderBoard(playerState.board, false); // Player board
        this.gameplayRenderer.renderHand(playerState.hand); // Player hand
        this.gameplayRenderer.renderBoard(opponentState.board || [], true); // Opponent board

        // Delegate control updates to the Controller
        this.gameplayController.updateGameControls(gameState);

        // Handle Game Over state
        if (gameState.gameOver && !this.gameOverHandled) { // Prevent multiple triggers
            console.log("Game is over, final UI state.");
            this.uiManager.showGameOver?.(gameState.winner, playerState.score, gameState.turn);
            this.gameOverHandled = true; // Mark as handled
        } else if (!gameState.gameOver) {
            this.gameOverHandled = false; // Reset if game restarts
        }

        console.log("Gameplay: UI Update Complete.");
    }
}