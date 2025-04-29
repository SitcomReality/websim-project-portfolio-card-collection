import { AttackHandler } from './AttackHandler.js';
import { DirectAttackHandler } from './DirectAttackHandler.js';
import { BoardCleanup } from './BoardCleanup.js';

export class CombatResolver {
    constructor(gameEngine, uiManager) {
        this.gameEngine = gameEngine;
        this.uiManager = uiManager;
        this.attackHandler = new AttackHandler(gameEngine, uiManager);
        this.directAttackHandler = new DirectAttackHandler(gameEngine, uiManager);
        this.boardCleanup = new BoardCleanup(gameEngine, uiManager);
        this.combatSafetyCounter = 0; // Prevent infinite loops in combat
        this.MAX_COMBAT_ITERATIONS = 20; // Safety limit
    }

    async resolveCombat() {
        let playerBoard = this.gameEngine.getPlayerState().board;
        let opponentBoard = this.gameEngine.getOpponentState().board;
        this.combatSafetyCounter = 0; // Reset counter for each combat phase

        console.log("--- Combat Phase Start ---");
        await this.uiManager?.showCombatStart?.();
        await this.uiManager?.delay(300);

        let combatRound = 1;
        let combatOccurs = true; // Assume combat happens initially
        let currentPlayerAttacks;

        // Determine initial conditions for combat loop
        if (playerBoard.length > 0 && opponentBoard.length > 0) {
            currentPlayerAttacks = playerBoard.length >= opponentBoard.length;
            if (playerBoard.length === opponentBoard.length) {
                currentPlayerAttacks = Math.random() < 0.5;
            }
        } else {
            combatOccurs = false; // No board vs board if one side is empty
        }

        // --- Main Combat Loop ---
        while (combatOccurs) {
            playerBoard = this.gameEngine.getPlayerState().board; // Refresh board state
            opponentBoard = this.gameEngine.getOpponentState().board;

            if (this.combatSafetyCounter++ > this.MAX_COMBAT_ITERATIONS) {
                console.error("Combat safety limit reached! Aborting combat loop.");
                combatOccurs = false; // Break loop
                break;
            }

            // Get current valid attackers for termination check
            const possiblePlayerAttackers = this.attackHandler.getValidAttackers(playerBoard);
            const possibleOpponentAttackers = this.attackHandler.getValidAttackers(opponentBoard);

            // --- Termination Checks for Board vs Board ---
            if (possiblePlayerAttackers.length === 0 && possibleOpponentAttackers.length === 0) {
                console.log(`--- Combat Round ${combatRound}: Neither side has attackers ready. Ending board combat.`);
                combatOccurs = false; // End the loop
                break;
            }
            if (playerBoard.length === 0 || opponentBoard.length === 0 || possiblePlayerAttackers.length === 0 || possibleOpponentAttackers.length === 0) {
                console.log(`--- Combat Round ${combatRound}: One side has no attackers/board. Ending board combat.`);
                combatOccurs = false; // End the loop, proceed to direct attack check
                break;
            }

            console.log(`--- Combat Round ${combatRound} ---`);

            // --- Determine Attacker & Perform Attack ---
            const attackingBoard = currentPlayerAttacks ? playerBoard : opponentBoard;
            const defendingBoard = currentPlayerAttacks ? opponentBoard : playerBoard;
            const attackerName = currentPlayerAttacks ? 'Player' : 'Opponent';

            // Delegate the attack turn logic
            await this.attackHandler.performAttackTurn(attackingBoard, defendingBoard, attackerName);

            // --- Cleanup (Crucial Step) ---
            // Delegate the cleanup logic
            console.log("Cleaning up boards after attack turn...");
            await this.boardCleanup.cleanupBothBoards();

            // --- Prepare for Next Round ---
            // Check board states again *after* cleanup
            playerBoard = this.gameEngine.getPlayerState().board;
            opponentBoard = this.gameEngine.getOpponentState().board;

            // If boards were cleared by the attack/cleanup, end loop
            if (playerBoard.length === 0 || opponentBoard.length === 0) {
                 console.log("One or both boards cleared by combat/cleanup. Ending board combat loop.");
                 combatOccurs = false;
                 break;
            }

            // Swap attacker for next round
            currentPlayerAttacks = !currentPlayerAttacks;
            combatRound++;
            await this.uiManager?.delay(400); // Pause between attack turns
        } // End while(combatOccurs)

        console.log("Board combat loop finished.");

        // --- Direct Attack Phase ---
        playerBoard = this.gameEngine.getPlayerState().board; // Refresh board state
        opponentBoard = this.gameEngine.getOpponentState().board;
        // Let the DirectAttackHandler figure out who attacks whom
        await this.directAttackHandler.handleDirectAttacks(playerBoard, opponentBoard);

        // Check game over after direct attack
        if (this.gameEngine.player.isDefeated()) {
            console.log("Player defeated during combat resolution!");
            this.gameEngine.gameState.setGameOver(false); // Player lost
        }

        // --- Final Cleanup ---
        // Ensure everything is truly cleaned up, especially if safety limits were hit
        console.log("Running final cleanup pass after all combat.");
        await this.boardCleanup.finalCleanupPass();

        console.log("--- Combat Phase End ---");
        await this.uiManager?.showCombatEnd?.();
    }
}