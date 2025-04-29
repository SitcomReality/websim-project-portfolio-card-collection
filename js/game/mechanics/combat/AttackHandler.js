/**
 * Handles the logic for a single attack between two cards during combat.
 */
export class AttackHandler {
    constructor(gameEngine, uiManager) {
        this.gameEngine = gameEngine;
        this.uiManager = uiManager;
    }

    /** Filters a board for cards that can currently attack */
    getValidAttackers(board) {
        return board.filter(c => c.power > 0 && c.canAttack);
    }

    /**
     * Performs a single attack turn: selects an attacker and defender, calculates and applies damage.
     * @param {GameCard[]} attackingBoard - The board initiating the attack.
     * @param {GameCard[]} defendingBoard - The board receiving the attack.
     * @param {string} attackerName - "Player" or "Opponent".
     */
    async performAttackTurn(attackingBoard, defendingBoard, attackerName) {
        // Select attacker (must be able to attack and have > 0 power)
        const possibleAttackers = this.getValidAttackers(attackingBoard);
        if (possibleAttackers.length === 0) {
            console.log(`${attackerName} has no cards ready to attack this round.`);
            return; // Nothing to do this turn
        }
        // Simple random attacker - CAN BE IMPROVED LATER (e.g., highest power, AI choice)
        const attacker = possibleAttackers[Math.floor(Math.random() * possibleAttackers.length)];

        // Select defender (cannot be stealthed)
        const possibleDefenders = defendingBoard.filter(c => !c.isStealthed);
        if (possibleDefenders.length === 0) {
            console.log(`${attackerName}'s opponent has no valid targets (all stealthed?). ${attacker.project.title} cannot attack.`);
            attacker.attack(); // Still consumes the attack action (loses stealth, sets canAttack=false)
            this.uiManager?.updateCardStats?.(attacker);
            return; // Cannot attack
        }
        // Simple random defender - CAN BE IMPROVED LATER (e.g., prioritize threats, AI choice)
        const defender = possibleDefenders[Math.floor(Math.random() * possibleDefenders.length)];

        console.log(`${attackerName}'s ${attacker.project.title} (${attacker.power}/${attacker.health}) attacks ${defender.project.title} (${defender.power}/${defender.health})`);

        // Mark attacker as having acted (loses stealth, cannot attack again this *combat phase*)
        // Do this BEFORE dealing damage in case effects depend on attack state
        attacker.attack();
        this.uiManager?.updateCardStats?.(attacker); // Update attacker UI (e.g., remove can-attack indicator)

        await this.uiManager?.animateAttack?.(attacker, defender); // Visual animation

        // Calculate damage
        const damageToDefender = attacker.power;
        const damageToAttacker = defender.power; // Potential retaliation damage

        // Apply damage to defender
        console.log(`Defender ${defender.project.title} takes ${damageToDefender} damage.`);
        // Pass engine for onDamaged trigger within takeDamage
        const defenderDestroyed = defender.takeDamage(damageToDefender, this.gameEngine);
        this.uiManager?.updateCardStats?.(defender); // Update defender UI immediately

        // Apply retaliation damage to attacker only if defender survived and has power
        if (!defenderDestroyed && damageToAttacker > 0) {
            console.log(`Attacker ${attacker.project.title} takes ${damageToAttacker} retaliation damage.`);
            // Pass engine for onDamaged trigger within takeDamage
            const attackerDestroyed = attacker.takeDamage(damageToAttacker, this.gameEngine);
            this.uiManager?.updateCardStats?.(attacker); // Update attacker UI
        } else if (defenderDestroyed) {
            console.log(`Attacker ${attacker.project.title} takes no retaliation damage because defender was destroyed.`);
        } else {
             console.log(`Attacker ${attacker.project.title} takes no retaliation damage because defender has 0 power.`);
        }

        // Note: Actual destruction (removal from board, death effects) is handled by BoardCleanup after this.
    }
}