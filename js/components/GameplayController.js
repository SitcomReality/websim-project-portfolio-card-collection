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
            // UIManager should show toasts for specific reasons (hand full, fatigue)
            // No generic toast needed here unless drawCard returns a specific error message
        }
    }

    handleEndTurnClick() {
        if (!this.gameEngine.isPlayerTurn() || this.gameEngine.isGameOver() || !this.gameEngine.hasGameStarted()) return;
        // Disable controls immediately for better UX before async turn processing
        this.updateGameControls({ ...this.gameEngine.getGameState(), isPlayerTurn: false });
        this.gameEngine.endTurn();
    }

    handleRestartGameClick() {
        console.log("GameplayController: Restarting game...");
        // Reset the engine state completely
        this.gameEngine.initializeNewGame();
        // Update UI to reflect reset state (empty boards etc.)
        this.uiManager.gameplayUpdater();
        // Show the begin button again, hide in-game controls
        // Ensure the game state passed reflects the reset state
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
            // UI feedback (shake, toast) is handled within Player.playCard or UIManager directly
        }
    }

    // Updates button visibility and disabled states based on game state
    updateGameControls(gameState) {
         if (!this.beginButton || !this.drawButton || !this.endTurnButton || !this.restartButton || !this.inGameControlsContainer || !this.playerHandElement || !this.playerBoardElement || !this.opponentBoardElement) return;

        const gameHasStarted = gameState.gameHasStarted; // True if game has begun (even if over)
        const isPlayerTurn = gameState.isPlayerTurn;     // True if it's currently the player's turn to act
        const isGameOver = gameState.gameOver;           // True if the game has ended

        // --- Visibility ---
        // Show "Begin Game" ONLY if the game hasn't started *or* if it's game over.
        // Hide "Begin Game" and show "Draw/End" if the game has started *and* is not over.
        if (!gameHasStarted || isGameOver) {
            this.beginButton.classList.remove('hidden');
            this.inGameControlsContainer.classList.add('hidden');
        } else {
            this.beginButton.classList.add('hidden');
            this.inGameControlsContainer.classList.remove('hidden');
        }

        // --- Enabled/Disabled States ---
        // "Draw Card" and "End Turn" are active only if the game has started, is NOT over, and IS the player's turn.
        const allowPlayerActions = gameHasStarted && !isGameOver && isPlayerTurn;
        this.drawButton.disabled = !allowPlayerActions;
        this.endTurnButton.disabled = !allowPlayerActions;

        // "Begin Game" button should be disabled if game is over (restart handles new game)
        this.beginButton.disabled = isGameOver;

        // "Restart Game" is always available.
        this.restartButton.disabled = false;

        // --- Interaction Areas ---
        // Player can interact with their hand only when it's their turn and they can take actions.
        this.playerHandElement.classList.toggle('disabled', !allowPlayerActions);
        // Boards are generally non-interactive for clicking, but reflect state.
        this.playerBoardElement.classList.toggle('disabled', !allowPlayerActions);
        this.opponentBoardElement.classList.toggle('disabled', true); // Opponent board always visually disabled
    }
}