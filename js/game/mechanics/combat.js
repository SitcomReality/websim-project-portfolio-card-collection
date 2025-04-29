import { applyOnDeathEffects, applyAuraEffects } from './abilities.js';

export class CombatResolver {
    constructor(gameEngine, uiManager) {
        this.gameEngine = gameEngine;
        this.uiManager = uiManager;
    }

    async resolveCombat() {
        const playerBoard = this.gameEngine.getPlayerState().board;
        const opponentBoard = this.gameEngine.getOpponentState().board;

        console.log("--- Combat Phase Start ---");
        await this.uiManager?.showCombatStart?.(); // Optional UI cue
        await this.uiManager?.delay(500); // Pause before combat starts

        // 1. Determine who attacks first
        let currentPlayerAttacks;
        if (playerBoard.length > 0 && opponentBoard.length === 0) {
             currentPlayerAttacks = true; // Player attacks directly
        } else if (opponentBoard.length > 0 && playerBoard.length === 0) {
             currentPlayerAttacks = false; // Opponent attacks directly
        } else if (playerBoard.length > 0 && opponentBoard.length > 0) {
            // Both have cards, determine starting attacker
            currentPlayerAttacks = playerBoard.length >= opponentBoard.length;
            if (playerBoard.length === opponentBoard.length) {
                currentPlayerAttacks = Math.random() < 0.5;
            }
             console.log(`Board Combat starts. ${currentPlayerAttacks ? 'Player' : 'Opponent'} attacks first.`);
        } else {
            // Both boards empty, combat ends immediately
            console.log("Both boards empty. Combat phase skipped.");
             await this.uiManager?.showCombatEnd?.();
            return;
        }


        // 2. Attack Loop (only if both boards have cards)
        let combatRound = 1;
        while (playerBoard.length > 0 && opponentBoard.length > 0) {
            console.log(`--- Combat Round ${combatRound} ---`);
            const attackingBoard = currentPlayerAttacks ? playerBoard : opponentBoard;
            const defendingBoard = currentPlayerAttacks ? opponentBoard : playerBoard;
            const attackerName = currentPlayerAttacks ? 'Player' : 'Opponent';

            await this.performAttackTurn(attackingBoard, defendingBoard, attackerName);

            // Check for destroyed cards immediately after an attack resolves
            // We need to check *both* boards as retaliation can destroy attackers
            await this.cleanupBoard(playerBoard, opponentBoard); // Cleanup player board, trigger deaths
            await this.cleanupBoard(opponentBoard, playerBoard); // Cleanup opponent board, trigger deaths

            // Check if combat should continue
            if (playerBoard.length > 0 && opponentBoard.length > 0) {
                // Swap attacker for next turn
                currentPlayerAttacks = !currentPlayerAttacks;
                combatRound++;
                await this.uiManager?.delay(500); // Pause between attacks
            } else {
                break; // Exit loop if one side is wiped out
            }
        }

        console.log("Board combat loop finished.");

        // 3. Direct Attack Phase (if one side has cards left)
        if (playerBoard.length > 0 && opponentBoard.length === 0) {
            console.log("Player performs direct attack.");
            await this.performDirectAttack(playerBoard, false); // Player attacks opponent (score)
        } else if (opponentBoard.length > 0 && playerBoard.length === 0) {
            console.log("Opponent performs direct attack.");
            await this.performDirectAttack(opponentBoard, true); // Opponent attacks player (sanity)
        }

        console.log("--- Combat Phase End ---");
        await this.uiManager?.showCombatEnd?.(); // Optional UI cue
    }

    async performAttackTurn(attackingBoard, defendingBoard, attackerName) {
        // Select attacker (must be able to attack)
        const possibleAttackers = attackingBoard.filter(c => c.canAttack && c.power > 0); // Must have > 0 power to attack
        if (possibleAttackers.length === 0) {
            console.log(`${attackerName} has no cards ready to attack.`);
            // Even if no attack happens, reset attack state for next turn's calculation if needed? No, reset happens at turn start.
            return; // Skip turn if no attackers available
        }
        // Simple random attacker for now
        const attacker = possibleAttackers[Math.floor(Math.random() * possibleAttackers.length)];

        // Select defender (cannot be stealthed)
        const possibleDefenders = defendingBoard.filter(c => !c.isStealthed);
        if (possibleDefenders.length === 0) {
            console.log(`${attackerName}'s opponent has no valid targets (all stealthed?). Attack fizzles.`);
            attacker.attack(); // Still consumes the attack action (loses stealth, sets canAttack=false)
            this.uiManager?.updateCardStats?.(attacker); // Update UI if stealth was lost
            return;
        }
        // Simple random defender for now
        const defender = possibleDefenders[Math.floor(Math.random() * possibleDefenders.length)];

        console.log(`${attackerName}'s ${attacker.project.title} (${attacker.power}/${attacker.health}) attacks ${defender.project.title} (${defender.power}/${defender.health})`);

        await this.uiManager?.animateAttack?.(attacker, defender); // Visual animation

        // Calculate damage (before applying, in case one dies mid-combat)
        const damageToDefender = attacker.power;
        const damageToAttacker = defender.power; // Retaliation damage

        // Apply damage
        console.log(`Defender ${defender.project.title} takes ${damageToDefender} damage.`);
        defender.takeDamage(damageToDefender);
        // Attacker takes damage only if defender is still alive and has power
        if (defender.health > 0 && damageToAttacker > 0) {
             console.log(`Attacker ${attacker.project.title} takes ${damageToAttacker} retaliation damage.`);
             attacker.takeDamage(damageToAttacker);
        } else if (damageToAttacker > 0) {
            console.log(`Attacker ${attacker.project.title} takes no retaliation damage because defender was destroyed or has 0 power.`);
        }


        // Mark attacker as having acted (loses stealth if applicable, marked as cannot attack again this combat phase)
        attacker.attack();

        // Update UI for stats changes AFTER damage applied
        this.uiManager?.updateCardStats?.(attacker);
        this.uiManager?.updateCardStats?.(defender);
    }

    async cleanupBoard(boardToCheck, opponentBoard) {
        const destroyedCards = [];
        const ownerName = boardToCheck === this.gameEngine.getPlayerState().board ? "Player" : "Opponent";

        for (let i = boardToCheck.length - 1; i >= 0; i--) {
            const card = boardToCheck[i];
            if (card.isDestroyed()) { // Use isDestroyed method
                console.log(`${ownerName}'s ${card.project.title} was destroyed.`);
                await this.uiManager?.animateCardDestroyed?.(card); // Visual removal animation
                const destroyedCard = boardToCheck.splice(i, 1)[0]; // Remove from logical board *before* triggering effects
                destroyedCards.push(destroyedCard);
                // UIManager handles the actual element removal after animation
                this.uiManager?.unregisterCardElement?.(destroyedCard.id);
            }
        }

        // Trigger death effects AFTER removing all destroyed cards in this pass
        // This prevents effects from targeting already removed cards in the same pass
        if (destroyedCards.length > 0) {
            console.log(`Processing ${destroyedCards.length} deathrattles for ${ownerName}...`);
            for (const deadCard of destroyedCards) {
                await applyOnDeathEffects(deadCard, opponentBoard, this.gameEngine, this.uiManager); // Pass UI Manager
                await this.uiManager?.delay(300); // Small delay for effect clarity
            }

            // After death effects, check opponent board again for newly destroyed cards
            // This handles chain reactions (e.g., Test deathrattle destroying another card)
            // Important: Avoid infinite loops if death effects cause more deaths! Add a safety counter?
             await this.cleanupBoard(opponentBoard, boardToCheck); // Check the *other* board now

            // Re-apply auras as the board state has changed significantly
            console.log("Re-applying auras after card destruction...");
            applyAuraEffects(this.gameEngine.getPlayerState().board, this.uiManager); // Pass UI Manager
            applyAuraEffects(this.gameEngine.getOpponentState().board, this.uiManager);
            // No need to call updateBoard here, applyAuraEffects should trigger necessary UI updates via uiManager.updateCardStats
        }
    }

    async performDirectAttack(attackingBoard, isOpponentAttacking) {
        let totalDamage = 0;
        const validAttackers = attackingBoard.filter(card => card.power > 0);

        if (validAttackers.length === 0) {
            console.log("Direct attack phase: No cards with power > 0.");
            return;
        }

        validAttackers.forEach(card => {
            totalDamage += card.power;
        });

        if (totalDamage <= 0) return; // Should be covered by filter, but safety check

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
            if (playerDefeated) {
                console.log("Player defeated by direct attack!");
                this.gameEngine.gameState.setGameOver(false); // Player lost
            }
        } else {
            console.log(`Player deals ${totalDamage} direct damage to Opponent.`);
            this.gameEngine.player.addScore(totalDamage); // Add to player score
             this.uiManager?.updatePlayerResources( // Update UI immediately
                 this.gameEngine.player.getSanity(),
                 this.gameEngine.player.getPatience(),
                 this.gameEngine.player.getMaxPatience(),
                 this.gameEngine.player.getScore()
             );
            // Add opponent defeat condition here if applicable
        }
    }
}