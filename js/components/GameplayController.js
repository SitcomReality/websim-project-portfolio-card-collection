export class GameplayController {
    constructor(
        gameEngine, uiManager,
        beginButton, drawButton, endTurnButton, restartButton, inGameControlsContainer,
        playerHandElement, playerBoardElement, opponentBoardElement,
        beginMatchCallback // Callback from Gameplay to start the match
    ) {
        this.gameEngine = gameEngine;
        this.uiManager = uiManager;
        this.beginButton = beginButton;
        this.drawButton = drawButton;
        this.endTurnButton = endTurnButton;
        this.restartButton = restartButton;
        this.inGameControlsContainer = inGameControlsContainer;
        this.playerHandElement = playerHandElement;
        this.playerBoardElement = playerBoardElement;
        this.opponentBoardElement = opponentBoardElement;
        this.beginMatchCallback = beginMatchCallback;

        // Validate required elements/callbacks
        if (!this.beginButton || !this.drawButton || !this.endTurnButton || !this.restartButton || !this.inGameControlsContainer ||
            !this.playerHandElement || !this.playerBoardElement || !this.opponentBoardElement || !this.beginMatchCallback) {
             console.error("GameplayController: Critical control elements or callback missing!");
             return;
        }

        this.boundPlayCardHandler = null;

        this.setupEventListeners();
    }

    setupEventListeners() {
        this.beginButton.addEventListener('click', () => this.handleBeginGameClick());
        this.drawButton.addEventListener('click', () => this.handleDrawCardClick());
        this.endTurnButton.addEventListener('click', () => this.handleEndTurnClick());
        this.restartButton.addEventListener('click', () => this.handleRestartGameClick());
    }

    handleBeginGameClick() {
        if (this.gameEngine.hasGameStarted()) return; // Don't do anything if already started
        console.log("GameplayController: Begin Game clicked.");
        // Hide begin, show others - do this immediately for responsiveness
        this.beginButton.classList.add('hidden');
        this.inGameControlsContainer.classList.remove('hidden');
        // Call the callback provided by Gameplay.js to start the engine's sequence
        this.beginMatchCallback();
    }

    handleDrawCardClick() {
        if (!this.gameEngine.isPlayerTurn() || this.gameEngine.isGameOver() || !this.gameEngine.hasGameStarted()) return;
        const drew = this.gameEngine.playerDrawCard();
        if (drew) {
            this.uiManager.gameplayUpdater();
        } else {
            this.uiManager.showToast("Cannot draw card (Hand full or deck empty).");
        }
    }

    handleEndTurnClick() {
        if (!this.gameEngine.isPlayerTurn() || this.gameEngine.isGameOver() || !this.gameEngine.hasGameStarted()) return;
        this.updateGameControls(this.gameEngine.getGameState());
        this.gameEngine.endTurn();
    }

    handleRestartGameClick() {
        console.log("GameplayController: Restarting game...");
        // Reset the engine state completely
        this.gameEngine.initializeNewGame();
        // Update UI to reflect reset state (empty boards etc.)
        this.uiManager.gameplayUpdater();
        // Show the begin button again
        this.updateGameControls(this.gameEngine.getGameState());
        this.uiManager.showToast("New Game Ready!");
        // Hide game over overlay if it's visible
        const overlay = document.getElementById('game-over-overlay');
        if (overlay) overlay.style.display = 'none';
    }

    handlePlayCardClick(cardId) {
        if (!this.gameEngine.isPlayerTurn() || this.gameEngine.isGameOver() || !this.gameEngine.hasGameStarted()) return;

        console.log(`Attempting to play card via Controller: ${cardId}`);
        const played = this.gameEngine.playCard(cardId);

        if (played) {
            console.log(`Card ${cardId} played successfully.`);
            this.uiManager.gameplayUpdater();
        } else {
            console.log(`Card ${cardId} could not be played (handled by engine/player).`);
            // Optional: Could trigger cannot play animation here if engine doesn't
        }
    }

    // Updates button visibility and disabled states based on game state
    updateGameControls(gameState) {
         if (!this.beginButton || !this.drawButton || !this.endTurnButton || !this.restartButton || !this.inGameControlsContainer || !this.playerHandElement || !this.playerBoardElement || !this.opponentBoardElement) return;

        const gameHasStarted = gameState.gameHasStarted;
        const isPlayerTurn = gameState.isPlayerTurn;
        const isGameOver = gameState.gameOver;

        // Handle visibility of Begin vs. In-Game controls
        if (gameHasStarted) {
            this.beginButton.classList.add('hidden');
            this.inGameControlsContainer.classList.remove('hidden');
        } else {
            this.beginButton.classList.remove('hidden');
            this.inGameControlsContainer.classList.add('hidden');
        }

        // Handle enabled/disabled state of active controls
        this.drawButton.disabled = !isPlayerTurn || isGameOver || !gameHasStarted;
        this.endTurnButton.disabled = !isPlayerTurn || isGameOver || !gameHasStarted;
        this.restartButton.disabled = false; // Always allow restarting

        // Disable interaction with hand if it's not player's turn or game hasn't started/is over
        this.playerHandElement.classList.toggle('disabled', !isPlayerTurn || isGameOver || !gameHasStarted);
        // Boards are usually non-interactive anyway, but good practice to reflect state
        this.playerBoardElement.classList.toggle('disabled', !isPlayerTurn || isGameOver || !gameHasStarted);
        this.opponentBoardElement.classList.toggle('disabled', true); // Opponent board always disabled
    }
}