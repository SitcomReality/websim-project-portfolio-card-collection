import { GameState } from './GameState.js';

export class TurnManager {
    constructor(gameState, player, opponent, uiManager, combatResolver) {
        this.gameState = gameState;
        this.player = player;
        this.opponent = opponent;
        this.uiManager = uiManager;
        this.combatResolver = combatResolver;
        if (!this.combatResolver) {
            console.error("TurnManager requires a valid CombatResolver instance!");
            // Fallback or throw error? For now, log error.
        }
    }

    startGame() {
        console.log("TurnManager: Starting game flow.");
        this.gameState.reset();
        console.log(`--- Player Turn ${this.gameState.getTurn()} Start ---`);
        this.player.startTurn();
        this.uiManager?.updatePlayerResources(
            this.player.getSanity(),
            this.player.getPatience(),
            this.player.getMaxPatience(),
            this.player.getScore()
        );
    }

    async playerEndTurn() {
        if (!this.gameState.isPlayerCurrentTurn() || this.gameState.isGameOver()) return;
        console.log("--- Player Ends Turn ---");
        this.gameState.setPlayerTurn(false);
        this.uiManager?.updateGameControls?.(this.gameState);
        await this.startOpponentTurn();
        if (!this.gameState.isGameOver()) {
            this.startNextPlayerTurn();
        } else {
            this.handleGameOver();
        }
    }

    async startOpponentTurn() {
        if (this.gameState.isGameOver()) return;
        console.log(`--- Opponent Turn ${this.gameState.getTurn()} Start ---`);
        this.opponent.startTurn();
        await this.opponent.performTurnActions(this.gameState, this.player, this.combatResolver);
        if (this.gameState.isGameOver()) {
            return;
        }
        await this.startCombatPhase();
    }

    async startCombatPhase() {
        if (this.gameState.isGameOver()) return;
        if (!this.combatResolver) {
            console.error("Cannot resolve combat: CombatResolver is missing.");
            return;
        }
        await this.combatResolver.resolveCombat();
        this.checkGameOverConditions();
    }

    startNextPlayerTurn() {
        if (this.gameState.isGameOver()) return;
        this.gameState.incrementTurn();
        this.gameState.setPlayerTurn(true);
        console.log(`--- Player Turn ${this.gameState.getTurn()} Start ---`);
        this.player.startTurn();
        this.uiManager?.updateUI?.();
        this.uiManager?.updateGameControls?.(this.gameState);
    }

    checkGameOverConditions() {
        if (this.gameState.isGameOver()) return;
        if (this.player.getSanity() <= 0) {
            this.gameState.setGameOver(false);
            console.log("Game Over: Player sanity reached 0.");
        }
    }

    handleGameOver() {
        console.log("TurnManager: Handling game over.");
        const winner = this.gameState.winner;
        const score = this.player.getScore();
        const turns = this.gameState.getTurn();
        this.uiManager?.showGameOver?.(winner, score, turns);
        this.uiManager?.updateGameControls?.(this.gameState);
    }
}