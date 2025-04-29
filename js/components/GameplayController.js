export class GameplayController {
    constructor(gameEngine, uiManager, drawButton, endTurnButton, restartButton, playerHandElement, playerBoardElement, opponentBoardElement) {
        this.gameEngine = gameEngine;
        this.uiManager = uiManager;
        this.drawButton = drawButton;
        this.endTurnButton = endTurnButton;
        this.restartButton = restartButton;
        this.playerHandElement = playerHandElement;
        this.playerBoardElement = playerBoardElement; 
        this.opponentBoardElement = opponentBoardElement; 

        if (!this.drawButton || !this.endTurnButton || !this.restartButton || !this.playerHandElement || !this.playerBoardElement || !this.opponentBoardElement) {
             console.error("GameplayController: Critical control or board elements not found in DOM!");
             return;
        }

        this.boundPlayCardHandler = null; 

        this.setupEventListeners();
    }

    setupEventListeners() {
        this.drawButton.addEventListener('click', () => this.handleDrawCardClick());
        this.endTurnButton.addEventListener('click', () => this.handleEndTurnClick());
        this.restartButton.addEventListener('click', () => this.handleRestartGameClick());
    }

    handleDrawCardClick() {
        if (!this.gameEngine.isPlayerTurn() || this.gameEngine.isGameOver()) return;
        const drew = this.gameEngine.playerDrawCard();
        if (drew) {
            this.uiManager.gameplayUpdater(); 
        } else {
            this.uiManager.showToast("Cannot draw card (Hand full or deck empty).");
        }
    }

    handleEndTurnClick() {
        if (!this.gameEngine.isPlayerTurn() || this.gameEngine.isGameOver()) return;
        this.updateGameControls(this.gameEngine.getGameState()); 
        this.gameEngine.endTurn(); 
    }

    handleRestartGameClick() {
        console.log("GameplayController: Restarting game...");
        this.gameEngine.startGame();
        this.uiManager.gameplayUpdater(); 
        this.uiManager.showToast("New Game Started!");
    }

    handlePlayCardClick(cardId) {
        if (!this.gameEngine.isPlayerTurn() || this.gameEngine.isGameOver()) return;

        console.log(`Attempting to play card via Controller: ${cardId}`);
        const played = this.gameEngine.playCard(cardId);

        if (played) {
            console.log(`Card ${cardId} played successfully.`);
            this.uiManager.gameplayUpdater(); 
        } else {
            console.log(`Card ${cardId} could not be played (handled by engine/player).`);
        }
    }

    updateGameControls(gameState) {
         if (!this.drawButton || !this.endTurnButton || !this.restartButton || !this.playerHandElement || !this.playerBoardElement || !this.opponentBoardElement) return;

        const isPlayerTurn = gameState.isPlayerTurn;
        const isGameOver = gameState.gameOver;

        this.drawButton.disabled = !isPlayerTurn || isGameOver;
        this.endTurnButton.disabled = !isPlayerTurn || isGameOver;
        this.restartButton.disabled = false; 

        this.playerHandElement.classList.toggle('disabled', !isPlayerTurn || isGameOver);
        this.playerBoardElement.classList.toggle('disabled', true); 
        this.opponentBoardElement.classList.toggle('disabled', true); 
    }
}