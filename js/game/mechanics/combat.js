import { applyOnDeathEffects, applyAuraEffects } from './abilities.js';

export class CombatResolver {
    constructor(gameEngine, uiManager) {
        this.gameEngine = gameEngine;
        this.uiManager = uiManager;
    }

    async resolveCombat() {
        const playerBoard = this.gameEngine.getPlayerState().board;
        const opponentBoard = this.gameEngine.getOpponentState().board;

        console.log("Starting Combat Phase");
        await this.uiManager?.showCombatStart?.(); // Optional UI cue

        // 1. Determine who attacks first
        let currentPlayerAttacks = playerBoard.length >= opponentBoard.length;
        if (playerBoard.length === opponentBoard.length && playerBoard.length > 0) {
            currentPlayerAttacks = Math.random() < 0.5;
        }
        console.log(`Combat starts. ${currentPlayerAttacks ? 'Player' : 'Opponent'} attacks first.`);

        // 2. Attack Loop
        let combatRound = 1;
        while (playerBoard.length > 0 && opponentBoard.length > 0) {
            console.log(`--- Combat Round ${combatRound} ---`);
            const attackingBoard = currentPlayerAttacks ? playerBoard : opponentBoard;
            const defendingBoard = currentPlayerAttacks ? opponentBoard : playerBoard;
            const attackerName = currentPlayerAttacks ? 'Player' : 'Opponent';

            await this.performAttackTurn(attackingBoard, defendingBoard, attackerName);

            // Check for destroyed cards immediately after an attack resolves
            await this.cleanupBoard(playerBoard, opponentBoard); // Check both boards
            await this.cleanupBoard(opponentBoard, playerBoard);

            // Swap attacker for next turn if combat continues
            if (playerBoard.length > 0 && opponentBoard.length > 0) {
                currentPlayerAttacks = !currentPlayerAttacks;
                combatRound++;
            } else {
                break; // Exit loop if one side is wiped out
            }
             await this.uiManager?.delay(500); // Pause between attacks
        }

        console.log("Main combat loop finished.");

        // 3. Direct Attack Phase
        if (playerBoard.length > 0 && opponentBoard.length === 0) {
            console.log("Player performs direct attack.");
            await this.performDirectAttack(playerBoard, false); // Player attacks opponent (score)
        } else if (opponentBoard.length > 0 && playerBoard.length === 0) {
            console.log("Opponent performs direct attack.");
            await this.performDirectAttack(opponentBoard, true); // Opponent attacks player (sanity)
        }

        console.log("Combat Phase Ended");
        await this.uiManager?.showCombatEnd?.(); // Optional UI cue
    }

    async performAttackTurn(attackingBoard, defendingBoard, attackerName) {
        // Select attacker (must be able to attack)
        const possibleAttackers = attackingBoard.filter(c => c.canAttack);
        if (possibleAttackers.length === 0) {
            console.log(`${attackerName} has no cards ready to attack.`);
            return; // Skip turn if no attackers available
        }
        const attacker = possibleAttackers[Math.floor(Math.random() * possibleAttackers.length)];

        // Select defender (cannot be stealthed)
        const possibleDefenders = defendingBoard.filter(c => !c.isStealthed);
        if (possibleDefenders.length === 0) {
            console.log(`${attackerName}'s opponent has no valid targets (all stealthed?).`);
            attacker.attack(); // Still consumes the attack action even if no target
            return;
        }
        const defender = possibleDefenders[Math.floor(Math.random() * possibleDefenders.length)];

        console.log(`${attackerName}'s ${attacker.project.title} (${attacker.power}/${attacker.health}) attacks ${defender.project.title} (${defender.power}/${defender.health})`);

        await this.uiManager?.animateAttack?.(attacker, defender); // Visual animation

        // Calculate damage
        const damageToDefender = attacker.power;
        const damageToAttacker = defender.power; // Retaliation damage

        // Apply damage (takeDamage returns true if destroyed)
        defender.takeDamage(damageToDefender);
        attacker.takeDamage(damageToAttacker); // Attacker also takes damage

        // Mark attacker as having acted
        attacker.attack(); // Loses stealth if applicable, marked as cannot attack again this turn

        // Update UI for stats changes
        this.uiManager?.updateCardStats?.(attacker);
        this.uiManager?.updateCardStats?.(defender);
    }

    async cleanupBoard(boardToCheck, opponentBoard) {
        const destroyedCards = [];
        for (let i = boardToCheck.length - 1; i >= 0; i--) {
            const card = boardToCheck[i];
            if (card.health <= 0) {
                console.log(`${card.project.title} was destroyed.`);
                await this.uiManager?.animateCardDestroyed?.(card); // Visual removal
                const destroyedCard = boardToCheck.splice(i, 1)[0]; // Remove from logical board
                destroyedCards.push(destroyedCard);
                this.uiManager?.unregisterCardElement?.(destroyedCard.id);
            }
        }

        // Trigger death effects AFTER removing all destroyed cards in this pass
        for (const deadCard of destroyedCards) {
             applyOnDeathEffects(deadCard, opponentBoard, this.gameEngine);
             await this.uiManager?.delay?.(300); // Small delay for effect clarity
        }

        // Re-apply auras if board state changed
        if (destroyedCards.length > 0) {
            applyAuraEffects(boardToCheck); // Update remaining cards on this board
            applyAuraEffects(opponentBoard); // Opponent auras might be affected too
            this.uiManager?.updateBoard?.(boardToCheck); // Refresh UI for stat changes
            this.uiManager?.updateBoard?.(opponentBoard);
        }
    }

    async performDirectAttack(attackingBoard, isOpponentAttacking) {
        let totalDamage = 0;
        attackingBoard.forEach(card => {
            totalDamage += card.power;
        });

        if (totalDamage <= 0) return; // No damage to deal

        await this.uiManager?.animateDirectAttack?.(attackingBoard, isOpponentAttacking);

        if (isOpponentAttacking) {
            console.log(`Opponent deals ${totalDamage} direct damage to Player.`);
            const playerDefeated = this.gameEngine.player.takeDamage(totalDamage);
            if (playerDefeated) {
                this.gameEngine.gameState.setGameOver(false); // Player lost
            }
        } else {
            console.log(`Player deals ${totalDamage} direct damage to Opponent.`);
            this.gameEngine.player.addScore(totalDamage); // Add to player score
        }
    }
}