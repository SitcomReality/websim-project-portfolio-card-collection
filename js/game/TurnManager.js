/**
 * Manages the game turn sequence, including player actions, opponent AI, combat, and end-of-turn effects.
 */
export class TurnManager {
    constructor(gameState, player, opponent, uiManager, combatResolver, gameEngine) {
        this.gameState = gameState;
        this.player = player;
        this.opponent = opponent;
        this.uiManager = uiManager;
        this.combatResolver = combatResolver;
        this.gameEngine = gameEngine;
        this.isProcessingTurn = false;
    }

    /**
     * Executes the opponent's very first turn without combat.
     * Then transitions to the player's first turn.
     */
    async startInitialOpponentTurn() {
        if (this.isProcessingTurn) {
            console.warn("Already processing a turn.");
            return;
        }
        console.log("TurnManager: Starting Opponent's Initial Turn (No Combat).");
        this.isProcessingTurn = true;
        this.gameState.setPlayerTurn(false);
        this.uiManager?.updateGameControls?.(this.gameEngine.getGameState());

        // --- Opponent Setup & Actions ---
        this.opponent.startTurn();
        this.uiManager?.updateUI?.();
        await this.uiManager?.delay?.(800);

        try {
            await this.opponent.performTurnActions();
            this.uiManager?.updateUI?.();
            await this.uiManager?.delay?.(500);
        } catch (error) {
            console.error("Error during opponent's initial AI actions:", error);
        }

        // --- Opponent End of Turn Effects (Initial Turn) ---
        console.log("TurnManager: Triggering Opponent Initial End of Turn effects...");
        await this.opponent.triggerEndOfTurnEffects();
        await this.cleanupAfterEffects("Opponent Initial Turn");

        // --- NO COMBAT on initial turn ---
        console.log("TurnManager: Skipping combat after initial opponent turn.");

        // --- Transition to Player's First Turn ---
        if (!this.checkGameOverConditions()) {
            this.startNextPlayerTurn();
        } else {
            this.handleGameOver();
        }

        this.isProcessingTurn = false;
        console.log("TurnManager: Opponent's initial turn complete. Player turn starting.");
        this.uiManager?.updateUI?.();
        this.uiManager?.updateGameControls?.(this.gameEngine.getGameState());
    }

    async playerEndTurn() {
        if (!this.gameState.isPlayerCurrentTurn() || this.gameState.isGameOver() || this.isProcessingTurn) {
            console.log("Cannot end player turn now.");
            return;
        }

        console.log("TurnManager: Player ends turn.");
        this.isProcessingTurn = true;
        this.gameState.setPlayerTurn(false);
        this.uiManager?.updateGameControls?.(this.gameEngine.getGameState());

        // --- Player End of Turn Effects ---
        console.log("TurnManager: Triggering Player End of Turn effects...");
        await this.player.triggerEndOfTurnEffects();
        await this.cleanupAfterEffects("Player End of Turn");

        // Check game over after player's end-of-turn effects (e.g., effects that deal damage)
        if (this.checkGameOverConditions()) {
            this.handleGameOver();
            this.isProcessingTurn = false;
            this.uiManager?.updateUI?.();
            this.uiManager?.updateGameControls?.(this.gameEngine.getGameState());
            return;
        }

        // Short delay before opponent starts
        await this.uiManager?.delay?.(500);

        // Start the NORMAL opponent turn sequence (which includes combat)
        await this.startOpponentTurn();

        if (!this.checkGameOverConditions()) {
            this.startNextPlayerTurn();
        } else {
            this.handleGameOver();
        }

        this.isProcessingTurn = false;
        this.uiManager?.updateUI?.();
        this.uiManager?.updateGameControls?.(this.gameEngine.getGameState());
    }

    /** Starts a standard opponent turn, including combat phase */
    async startOpponentTurn() {
        if (this.gameState.isGameOver()) return;

        console.log("TurnManager: Opponent turn starts.");
        this.opponent.startTurn();
        this.uiManager?.updateUI?.();

        await this.uiManager?.delay?.(800);

        // Opponent performs actions (playing cards)
        try {
             await this.opponent.performTurnActions();
             this.uiManager?.updateUI?.();
             await this.uiManager?.delay?.(500);
        } catch (error) {
             console.error("Error during opponent AI actions:", error);
        }

        // Check game over after opponent actions (e.g., playing a card that wins the game)
        if (this.checkGameOverConditions()) {
             this.handleGameOver();
             return;
        }

        // --- Opponent End of Turn Effects ---
        console.log("TurnManager: Triggering Opponent End of Turn effects...");
        await this.opponent.triggerEndOfTurnEffects();
        await this.cleanupAfterEffects("Opponent End of Turn");

        // Check game over after opponent's end-of-turn effects
        if (this.checkGameOverConditions()) {
            this.handleGameOver();
            return;
        }

        // Start Combat Phase
        await this.startCombatPhase();

         console.log("TurnManager: Opponent turn finished (including combat).");
    }

    async startCombatPhase() {
        if (this.gameState.isGameOver()) return;

        console.log("TurnManager: Starting Combat Phase...");
        try {
             await this.combatResolver.resolveCombat();
             // UI updates for damage/deaths should happen within resolveCombat via UIManager
        } catch (error) {
             console.error("Error during combat resolution:", error);
             // Potentially set game state to error or try to recover?
        }
        console.log("TurnManager: Combat Phase Ended.");
        // No immediate UI update here, as it happens after startOpponentTurn completes or before startNextPlayerTurn.
    }

    startNextPlayerTurn() {
        if (this.gameState.isGameOver()) return;

        console.log("TurnManager: Starting next player turn.");
        this.gameState.incrementTurn();
        this.gameState.setPlayerTurn(true);
        this.player.startTurn();
    }

    /**
     * Cleans up boards after effects have resolved using the BoardCleanup instance.
     * @param {string} phaseName - Name of the phase for logging purposes.
     */
    async cleanupAfterEffects(phaseName) {
        console.log(`TurnManager: Cleaning up boards after ${phaseName} effects...`);
        // Call the cleanup method on the BoardCleanup instance within CombatResolver
        await this.combatResolver.boardCleanup.cleanupBothBoards();
        // No need for separate UI update here, cleanupBothBoards handles it if changes occurred.
        // await this.uiManager?.updateUI?.(); // Moved into cleanupBothBoards
        await this.uiManager?.delay(200);
    }

    checkGameOverConditions() {
        if (this.gameState.isGameOver()) return true;

        if (this.player.isDefeated()) {
            this.gameState.setGameOver(false);
            return true;
        }
        // Add opponent win condition if applicable (e.g., opponent sanity reaches 0)
        // if (this.opponent.isDefeated()) {
        //     this.gameState.setGameOver(true); // Player won
        //     return true;
        // }
        return false;
    }

    handleGameOver() {
        console.log(`TurnManager: Handling Game Over. Winner: ${this.gameState.winner}`);
        this.uiManager?.showGameOver?.(this.gameState.winner, this.player.getScore(), this.gameState.getTurn());
    }
}