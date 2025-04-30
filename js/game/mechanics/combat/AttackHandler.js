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
        // Make sure board is an array before filtering
        if (!Array.isArray(board)) {
             console.error("getValidAttackers received non-array:", board);
             return [];
        }
        return board.filter(c => c && c.power > 0 && c.canAttack);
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
        const possibleDefenders = defendingBoard.filter(c => c && !c.isStealthed); // Add null check for card
        if (possibleDefenders.length === 0) {
            console.log(`${attackerName}'s opponent has no valid targets (all stealthed?). ${attacker?.project?.title || 'Attacker'} cannot attack.`);
            if (attacker) {
                attacker.attack(); // Still consumes the attack action (loses stealth, sets canAttack=false)
                this.uiManager?.updateCardStats?.(attacker);
            }
            return; // Cannot attack
        }
        // Simple random defender - CAN BE IMPROVED LATER (e.g., prioritize threats, AI choice)
        const defender = possibleDefenders[Math.floor(Math.random() * possibleDefenders.length)];

        if (!attacker || !defender) {
            console.error("AttackHandler: Attacker or Defender selection resulted in null/undefined.", { attacker, defender });
            return;
        }

        // Calculate damage before marking attacker (in case power changes due to effects)
        const damageToDefender = attacker.power;
        const damageToAttacker = defender.power; // Potential retaliation damage

        console.log(`${attackerName}'s ${attacker.project.title} (${attacker.power}/${attacker.health}) attacks ${defender.project.title} (${defender.power}/${defender.health})`);

        // Mark attacker as having acted (loses stealth, cannot attack again this *combat phase*)
        // Do this BEFORE the animation/damage
        attacker.attack();
        this.uiManager?.updateCardStats?.(attacker); // Update attacker UI (e.g., remove can-attack indicator)

        // --- Animation ---
        // Pass the damage amount to the animation function
        await this.uiManager?.animateAttack?.(attacker, defender, damageToDefender); // Pass damage amount

        // --- Apply Damage ---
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

        // Note: Actual destruction (removal from board, death effects) is handled by BoardCleanup after this attack turn.
    }
}