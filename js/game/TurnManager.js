import { GameState } from './GameState.js';

export class TurnManager {
    constructor(gameState, player, opponent, uiManager, combatResolver) {
        this.gameState = gameState;
        this.player = player;
        this.opponent = opponent;
        this.uiManager = uiManager;
        this.combatResolver = combatResolver;
        this.isProcessingTurn = false; // Prevent overlapping turn actions
    }

    startGame() {
        console.log("TurnManager: Starting game, setting player turn.");
        this.gameState.reset();
        this.gameState.setPlayerTurn(true);
        this.player.startTurn(); // Player takes their first turn setup (draw, patience)
        this.uiManager?.updateUI?.(); // Update UI for the very start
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

        // Short delay before opponent starts
        await this.uiManager?.delay?.(500);

        await this.startOpponentTurn(); // This will include opponent actions and combat

        this.isProcessingTurn = false; // Re-enable turn processing

        // Check game over *after* combat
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

    async startOpponentTurn() {
        if (this.gameState.isGameOver()) return;

        console.log("TurnManager: Opponent turn starts.");
        this.opponent.startTurn();
        this.uiManager?.updateUI?.(); // Show opponent drew card, resources update

        await this.uiManager?.delay?.(800); // Pause for player to see opponent draw

        // Opponent performs actions (playing cards)
        try {
             await this.opponent.performTurnActions();
             this.uiManager?.updateUI?.(); // Update board after opponent plays cards
             await this.uiManager?.delay?.(500); // Pause after opponent actions
        } catch (error) {
             console.error("Error during opponent AI actions:", error);
             // Decide how to handle AI errors, maybe skip combat?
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
        this.uiManager?.updateUI?.(); // Update UI after combat resolves fully
    }

    startNextPlayerTurn() {
        if (this.gameState.isGameOver()) return;

        console.log("TurnManager: Starting next player turn.");
        this.gameState.incrementTurn();
        this.gameState.setPlayerTurn(true);
        this.player.startTurn(); // Player setup for the new turn
        // UI update happens after playerEndTurn finishes
    }

    checkGameOverConditions() {
        if (this.gameState.isGameOver()) return true; // Already over

        if (this.player.isDefeated()) {
            this.gameState.setGameOver(false); // Player lost
            return true;
        }
        // Add opponent defeat condition if applicable (e.g., opponent sanity or deck out)
        // if (this.opponent.isDefeated()) {
        //     this.gameState.setGameOver(true); // Player won
        //     return true;
        // }
        return false;
    }

    handleGameOver() {
        console.log(`TurnManager: Handling Game Over. Winner: ${this.gameState.winner}`);
        this.uiManager?.showGameOver?.(this.gameState.winner, this.player.getScore(), this.gameState.getTurn());
        this.uiManager?.updateGameControls?.(this.gameState); // Ensure controls are disabled
    }
}