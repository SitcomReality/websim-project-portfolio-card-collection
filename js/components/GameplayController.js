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
        // Hide begin, show others - let updateGameControls handle this after state change
        // Call the callback provided by Gameplay.js to start the engine's sequence
        this.beginMatchCallback();
    }

    handleDrawCardClick() {
        if (!this.gameEngine.isPlayerTurn() || this.gameEngine.isGameOver() || !this.gameEngine.hasGameStarted()) return;
        const drew = this.gameEngine.playerDrawCard();
        if (drew) {
            this.uiManager.gameplayUpdater();
        } else {
            // UI Manager shows toasts for specific reasons (hand full, fatigue)
            // No generic toast needed here unless drawCard returns a specific error message
        }
    }

    handleEndTurnClick() {
        if (!this.gameEngine.isPlayerTurn() || this.gameEngine.isGameOver() || !this.gameEngine.hasGameStarted()) return;
        // Disable controls immediately for better UX before async turn processing
        const currentState = this.gameEngine.getGameState();
        this.updateGameControls({ ...currentState, isPlayerTurn: false }); // Temporarily disable player actions
        this.gameEngine.endTurn(); // This will eventually call updateUI -> updateGameControls with the final state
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
         // Check if critical elements are missing
         if (!this.beginButton || !this.drawButton || !this.endTurnButton || !this.restartButton || !this.inGameControlsContainer || !this.playerHandElement || !this.playerBoardElement || !this.opponentBoardElement) return;

        const gameHasStarted = gameState.gameHasStarted; // True if game has begun (even if over)
        const isPlayerTurn = gameState.isPlayerTurn;     // True if it's currently the player's turn to act
        const isGameOver = gameState.gameOver;           // True if the game has ended

        let showBegin = false;
        let showInGame = false;
        let enableBegin = false;
        let enablePlayerActions = false;
        let enableHandInteraction = false;

        if (!gameHasStarted || isGameOver) {
            // State 1: Pre-Game or Game Over
            showBegin = true;
            showInGame = false;
            enableBegin = !isGameOver; // Enable Begin only if !gameHasStarted (i.e., pre-game)
            enablePlayerActions = false;
            enableHandInteraction = false;
        } else {
            // State 2 or 3: Game is Active (Started and Not Over)
            showBegin = false;
            showInGame = true;
            enableBegin = false;
            if (isPlayerTurn) {
                // State 2: Player's Turn (Active)
                enablePlayerActions = true;
                enableHandInteraction = true;
            } else {
                // State 3: Opponent's Turn (Active)
                enablePlayerActions = false;
                enableHandInteraction = false;
            }
        }

        // Apply Visibility
        this.beginButton.classList.toggle('hidden', !showBegin);
        this.inGameControlsContainer.classList.toggle('hidden', !showInGame);

        // Apply Enabled/Disabled States
        this.beginButton.disabled = !enableBegin;
        this.drawButton.disabled = !enablePlayerActions;
        this.endTurnButton.disabled = !enablePlayerActions;
        this.restartButton.disabled = false; // Restart is always enabled

        // Apply Interaction Area States
        this.playerHandElement.classList.toggle('disabled', !enableHandInteraction);
        // Boards are generally non-interactive for clicking, but reflect state visually.
        this.playerBoardElement.classList.toggle('disabled', !enableHandInteraction); // Can target own cards later?
        this.opponentBoardElement.classList.toggle('disabled', true); // Opponent board always visually disabled for clicks
    }
}