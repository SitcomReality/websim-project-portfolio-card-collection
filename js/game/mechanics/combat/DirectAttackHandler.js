/**
 * Handles the direct attack phase of combat, where remaining attackers target the opponent/player directly.
 */
export class DirectAttackHandler {
    constructor(gameEngine, uiManager) {
        this.gameEngine = gameEngine;
        this.uiManager = uiManager;
    }

    /** Filters a board for cards that can currently attack */
    getValidAttackers(board) {
        // Make sure board is an array before filtering
        if (!Array.isArray(board)) {
            console.error("getValidAttackers received non-array:", board);
            return [];
        }
        return board.filter(c => c && c.power > 0 && c.canAttack);
    }

    /**
     * Determines if direct attacks should occur and executes them.
     * @param {GameCard[]} currentPlayerBoard - Player board state after board combat.
     * @param {GameCard[]} currentOpponentBoard - Opponent board state after board combat.
     */
    async handleDirectAttacks(currentPlayerBoard, currentOpponentBoard) {
        // Re-validate attackers based on the final board state after combat loop/cleanup
        const validPlayerAttackers = this.getValidAttackers(currentPlayerBoard);
        const validOpponentAttackers = this.getValidAttackers(currentOpponentBoard);

        if (validPlayerAttackers.length > 0 && currentOpponentBoard.length === 0) {
            console.log("Player has attackers, Opponent board is empty. Player attacks for Score.");
            await this.performDirectAttack(validPlayerAttackers, false); // Player attacks opponent (score)
        } else if (validOpponentAttackers.length > 0 && currentPlayerBoard.length === 0) {
            console.log("Opponent has attackers, Player board is empty. Opponent attacks Player (Sanity).");
            await this.performDirectAttack(validOpponentAttackers, true); // Opponent attacks player (sanity)
            // Game over check happens after resolveCombat returns in CombatResolver/TurnManager
        } else {
            console.log("No direct attack phase needed (either boards aren't empty or no valid attackers remain).");
        }
    }

    /**
     * Performs direct attack against player (Sanity) or opponent (Score).
     * @param {GameCard[]} cardsPerformingDirectAttack - Array of cards attacking directly.
     * @param {boolean} isOpponentAttacking - True if opponent attacks player, false otherwise.
     */
    async performDirectAttack(cardsPerformingDirectAttack, isOpponentAttacking) {
        if (this.gameEngine.isGameOver()) return; // Don't attack if game ended mid-combat

        let totalDamage = 0;
        const attackerName = isOpponentAttacking ? "Opponent" : "Player";

        // Filter again for safety, ensuring cards are valid
        const validAttackers = cardsPerformingDirectAttack.filter(card => card && card.power > 0 && card.canAttack);

        if (validAttackers.length === 0) {
            console.log(`Direct attack phase (${attackerName}): No valid cards ready to attack.`);
            return;
        }

        console.log(`${attackerName} performing direct attack with ${validAttackers.length} card(s).`);

        validAttackers.forEach(card => {
            totalDamage += card.power;
            // Mark direct attackers as having attacked (loses stealth, sets canAttack=false)
            card.attack();
            this.uiManager?.updateCardStats(card);
        });

        if (totalDamage <= 0) {
            console.log(`Direct attack phase (${attackerName}): Total damage calculated is 0.`);
            return;
        }

        await this.uiManager?.animateDirectAttack?.(validAttackers, isOpponentAttacking);

        if (isOpponentAttacking) {
            console.log(`Opponent deals ${totalDamage} direct damage to Player.`);
            const playerDefeated = this.gameEngine.player.takeDamage(totalDamage);
            this.uiManager?.updatePlayerResources( // Update UI immediately
                this.gameEngine.player.getSanity(),
                this.gameEngine.player.getPatience(),
                this.gameEngine.player.getMaxPatience(),
                this.gameEngine.player.getScore()
            );
            // Game over check is handled by the caller (CombatResolver)
        } else {
            console.log(`Player deals ${totalDamage} direct damage to Opponent (Score).`);
            this.gameEngine.player.addScore(totalDamage); // Add to player score
            this.uiManager?.updatePlayerResources( // Update UI immediately
                this.gameEngine.player.getSanity(),
                this.gameEngine.player.getPatience(),
                this.gameEngine.player.getMaxPatience(),
                this.gameEngine.player.getScore()
            );
            // Opponent defeat condition could be added here if needed (e.g., score threshold)
        }
        await this.uiManager?.delay(200); // Short pause after direct attack resolution
    }
}