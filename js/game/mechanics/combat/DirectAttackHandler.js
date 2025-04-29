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
        return board.filter(c => c.power > 0 && c.canAttack);
    }

    /**
     * Determines if direct attacks should occur and executes them.
     * @param {GameCard[]} finalPlayerAttackers - Player cards potentially ready to attack directly.
     * @param {GameCard[]} finalOpponentAttackers - Opponent cards potentially ready to attack directly.
     */
    async handleDirectAttacks(finalPlayerAttackers, finalOpponentAttackers) {
        // Get current board state in case cleanup removed attackers just before this phase
        const playerBoard = this.gameEngine.getPlayerState().board;
        const opponentBoard = this.gameEngine.getOpponentState().board;

        // Re-validate attackers based on current board state
        const validPlayerAttackers = this.getValidAttackers(playerBoard);
        const validOpponentAttackers = this.getValidAttackers(opponentBoard);

        if (validPlayerAttackers.length > 0 && opponentBoard.length === 0) {
            console.log("Player has attackers, Opponent board is empty. Player attacks for Score.");
            await this.performDirectAttack(validPlayerAttackers, false); // Player attacks opponent (score)
        } else if (validOpponentAttackers.length > 0 && playerBoard.length === 0) {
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

        // Filter again for safety, though the calling logic should already do this
        const validAttackers = cardsPerformingDirectAttack.filter(card => card.power > 0 && card.canAttack); // Ensure they can still attack

        if (validAttackers.length === 0) {
            console.log(`Direct attack phase (${attackerName}): No cards with power > 0 ready to attack.`);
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