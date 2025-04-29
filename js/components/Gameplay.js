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
        // Specific buttons for controller
        this.beginButton = document.getElementById('begin-game');
        this.drawButton = document.getElementById('draw-card');
        this.endTurnButton = document.getElementById('end-turn');
        this.restartButton = document.getElementById('restart-game');
        this.inGameControlsContainer = document.getElementById('in-game-controls'); // Container for draw/end

        // Validate essential elements
        if (!this.playerBoardElement || !this.opponentBoardElement || !this.playerHandElement ||
            !this.sanityValueElement || !this.patienceValueElement || !this.patienceMaxElement ||
            !this.beginButton || !this.drawButton || !this.endTurnButton || !this.restartButton || !this.inGameControlsContainer) {
            console.error("Gameplay Initialization Error: One or more critical DOM elements are missing.");
            const gameplaySection = document.getElementById('gameplay-section');
            if (gameplaySection) {
                gameplaySection.innerHTML = '<p style="color: red; text-align: center;">Error: Failed to load game components. Please check console.</p>';
            }
            return; // Stop initialization
        }

        // Initialize Core Components
        this.uiManager = new UIManager();
        this.gameEngine = new GameEngine(this.gameProjects, this.uiManager);

        // Initialize Controller (needs engine, uiManager, buttons, interaction areas)
        this.gameplayController = new GameplayController(
            this.gameEngine,
            this.uiManager,
            // Pass all control buttons
            this.beginButton,
            this.drawButton,
            this.endTurnButton,
            this.restartButton,
            this.inGameControlsContainer, // Pass the container too
            // Pass interaction areas
            this.playerHandElement,
            this.playerBoardElement,
            this.opponentBoardElement,
            // Pass the callback for starting the match
            this.handleBeginMatchClick.bind(this)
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
        // GameplayController now manages control updates directly
        this.uiManager.updateGameControls = this.gameplayController.updateGameControls.bind(this.gameplayController);

        // Initial setup - Don't start the game logic yet, just set the initial UI state
        this.setupInitialView();
    }

    // Sets the initial view before the game starts (shows "Begin Game")
    setupInitialView() {
        console.log("Gameplay: Setting up initial view.");
        // Ensure engine is reset but not running turns
        this.gameEngine.initializeNewGame();
        // Update UI to show empty state and correct buttons
        this.updateUI();
        // Explicitly ensure correct buttons are shown initially by controller
        this.gameplayController.updateGameControls(this.gameEngine.getGameState());
    }

    // Called by GameplayController when "Begin Game" is clicked
    async handleBeginMatchClick() {
        console.log("Gameplay: Begin Match button clicked.");
        if (this.gameEngine.hasGameStarted()) return; // Prevent starting multiple times

        // Initialize game state and player/opponent hands/decks (already done in setupInitialView/initializeNewGame)
        // No need to call initializeNewGame again here if setupInitialView does it.

        // Start the first turn sequence (Opponent goes first)
        await this.gameEngine.startFirstTurnSequence();

        // Update UI after the opponent's initial turn is complete and player turn starts
        this.updateUI();
    }

    initialize() {
        // This method is less relevant now, setupInitialView handles the pre-game state
        console.log("Gameplay: Initializing...");
        // Ensure initial state is set correctly
        this.setupInitialView();
        console.log("Gameplay Initialized - Ready for 'Begin Game'.");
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
        // Make sure gameState includes the 'gameHasStarted' flag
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