/**
 * Manages the game turn sequence, including player actions, opponent AI, combat, and end-of-turn effects.
 */
export class TurnManager {
    constructor(gameState, player, opponent, uiManager, combatResolver) {
        this.gameState = gameState;
        this.player = player;
        this.opponent = opponent;
        this.uiManager = uiManager;
        this.combatResolver = combatResolver;
        this.isProcessingTurn = false; // Prevent overlapping turn actions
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
        this.gameState.setPlayerTurn(false); // Opponent goes first

        // --- Opponent Setup & Actions ---
        this.opponent.startTurn(); // Draw card, reset patience/attack state
        this.uiManager?.updateUI?.(); // Show opponent drew card, resources update
        await this.uiManager?.delay?.(800); // Pause for player to see opponent draw

        try {
            await this.opponent.performTurnActions(); // AI plays cards
            this.uiManager?.updateUI?.(); // Update board after opponent plays cards
            await this.uiManager?.delay?.(500); // Pause after opponent actions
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
            this.handleGameOver(); // Handle unlikely game over scenario
        }

        this.isProcessingTurn = false;
        console.log("TurnManager: Opponent's initial turn complete. Player turn starting.");
        this.uiManager?.updateUI?.(); // Final UI update before player takes control
        this.uiManager?.updateGameControls?.(this.gameState);
    }

    async playerEndTurn() {
        if (!this.gameState.isPlayerCurrentTurn() || this.gameState.isGameOver() || this.isProcessingTurn) {
            console.log("Cannot end player turn now.");
            return;
        }

        console.log("TurnManager: Player ends turn.");
        this.isProcessingTurn = true;
        this.gameState.setPlayerTurn(false);
        this.uiManager?.updateGameControls?.(this.gameState); // Disable player controls

        // --- Player End of Turn Effects ---
        console.log("TurnManager: Triggering Player End of Turn effects...");
        await this.player.triggerEndOfTurnEffects();
        await this.cleanupAfterEffects("Player End of Turn");

        // Check game over after player's end-of-turn effects (e.g., effects that deal damage)
        if (this.checkGameOverConditions()) {
            this.handleGameOver();
            this.isProcessingTurn = false;
            this.uiManager?.updateUI?.(); // Ensure UI is fully synced
            this.uiManager?.updateGameControls?.(this.gameState);
            return; // Stop turn progression
        }

        // Short delay before opponent starts
        await this.uiManager?.delay?.(500);

        // Start the NORMAL opponent turn sequence (which includes combat)
        await this.startOpponentTurn();

        this.isProcessingTurn = false; // Re-enable turn processing

        // Check game over *after* opponent's turn and combat
        if (!this.checkGameOverConditions()) {
            // If game is not over, start the next player turn
            this.startNextPlayerTurn();
        } else {
            // Game is over, handle it
            this.handleGameOver();
        }
        this.uiManager?.updateUI?.(); // Ensure UI is fully synced after opponent/combat/player start
        this.uiManager?.updateGameControls?.(this.gameState);
    }

    /** Starts a standard opponent turn, including combat phase */
    async startOpponentTurn() {
        if (this.gameState.isGameOver()) return;

        console.log("TurnManager: Opponent turn starts.");
        this.opponent.startTurn(); // Draw card, reset patience/attack state
        this.uiManager?.updateUI?.(); // Show opponent drew card, resources update

        await this.uiManager?.delay?.(800); // Pause for player to see opponent draw

        // Opponent performs actions (playing cards)
        try {
             await this.opponent.performTurnActions();
             this.uiManager?.updateUI?.(); // Update board after opponent plays cards
             await this.uiManager?.delay?.(500); // Pause after opponent actions
        } catch (error) {
             console.error("Error during opponent AI actions:", error);
        }

        // Check game over after opponent actions (e.g., playing a card that wins the game)
        if (this.checkGameOverConditions()) {
             this.handleGameOver();
             return; // Stop before EOT/Combat if game ended
        }

        // --- Opponent End of Turn Effects ---
        console.log("TurnManager: Triggering Opponent End of Turn effects...");
        await this.opponent.triggerEndOfTurnEffects();
        await this.cleanupAfterEffects("Opponent End of Turn");

        // Check game over after opponent's end-of-turn effects
        if (this.checkGameOverConditions()) {
            this.handleGameOver();
            return; // Stop before combat if game ended
        }

        // Start Combat Phase
        await this.startCombatPhase(); // COMBAT HAPPENS HERE IN NORMAL TURNS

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
        this.player.startTurn(); // Player setup for the new turn
        // UI update happens after playerEndTurn finishes and calls updateUI
    }

    async cleanupAfterEffects(phaseName) {
        console.log(`TurnManager: Cleaning up boards after ${phaseName} effects...`);
        // Important: Pass the correct 'otherBoard' context
        await this.combatResolver.cleanupBoard(this.player.getBoard(), this.opponent.getBoard());
        await this.combatResolver.cleanupBoard(this.opponent.getBoard(), this.player.getBoard());
        this.uiManager?.updateUI?.(); // Update UI after potential cleanup changes
        await this.uiManager?.delay(200); // Small delay after cleanup
    }

    checkGameOverConditions() {
        if (this.gameState.isGameOver()) return true; // Already over

        if (this.player.isDefeated()) {
            this.gameState.setGameOver(false); // Player lost
            return true;
        }
        // Add opponent defeat condition if applicable (e.g., opponent sanity or deck out)
        // Example:
        // const opponentState = this.gameEngine.getOpponentState();
        // if (opponentState.deckCount === 0 && opponentState.handCount === 0 && opponentState.board.length === 0) {
        //    console.log("Opponent out of cards, Player wins!");
        //    this.gameState.setGameOver(true); // Player won
        //    return true;
        // }
        return false;
    }

    handleGameOver() {
        console.log(`TurnManager: Handling Game Over. Winner: ${this.gameState.winner}`);
        this.uiManager?.showGameOver?.(this.gameState.winner, this.player.getScore(), this.gameState.getTurn());
        // Ensure controls are disabled via updateGameControls, called after state changes
    }
}