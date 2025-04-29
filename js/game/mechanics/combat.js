import { applyOnDeathEffects } from './abilities.js';
import { applyAuraEffects } from './auras.js'; // Correct import path

export class CombatResolver {
    constructor(gameEngine, uiManager) {
        this.gameEngine = gameEngine;
        this.uiManager = uiManager;
        this.combatSafetyCounter = 0; // Prevent infinite loops in cleanup
        this.MAX_COMBAT_ITERATIONS = 20; // Safety limit
    }

    async resolveCombat() {
        const playerBoard = this.gameEngine.getPlayerState().board;
        const opponentBoard = this.gameEngine.getOpponentState().board;
        this.combatSafetyCounter = 0; // Reset counter for each combat phase

        console.log("--- Combat Phase Start ---");
        await this.uiManager?.showCombatStart?.();
        await this.uiManager?.delay(300);

        // 1. Determine if combat happens and who attacks first
        let currentPlayerAttacks;
        let combatOccurs = playerBoard.length > 0 && opponentBoard.length > 0;
        let directAttackPhase = null; // 'player', 'opponent', or null

        if (combatOccurs) {
            currentPlayerAttacks = playerBoard.length >= opponentBoard.length;
            if (playerBoard.length === opponentBoard.length) {
                currentPlayerAttacks = Math.random() < 0.5;
            }
            console.log(`Board Combat starts. ${currentPlayerAttacks ? 'Player' : 'Opponent'} attacks first.`);
        } else if (playerBoard.length > 0) {
            directAttackPhase = 'player';
            console.log("Player attacks directly.");
        } else if (opponentBoard.length > 0) {
            directAttackPhase = 'opponent';
            console.log("Opponent attacks directly.");
        } else {
            console.log("Both boards empty. Combat phase skipped.");
            await this.uiManager?.showCombatEnd?.();
            return; // End combat phase early
        }

        // 2. Attack Loop (only if combatOccurs)
        let combatRound = 1;
        while (combatOccurs) {
            if (this.combatSafetyCounter++ > this.MAX_COMBAT_ITERATIONS) {
                console.error("Combat safety limit reached! Aborting combat phase.");
                break; // Prevent potential infinite loops
            }
            console.log(`--- Combat Round ${combatRound} ---`);
            const attackingBoard = currentPlayerAttacks ? playerBoard : opponentBoard;
            const defendingBoard = currentPlayerAttacks ? opponentBoard : playerBoard;
            const attackerName = currentPlayerAttacks ? 'Player' : 'Opponent';

            // Perform one attack turn
            await this.performAttackTurn(attackingBoard, defendingBoard, attackerName);

            // Cleanup *both* boards after the attack resolves (handles retaliation deaths)
            // Pass the *other* board for potential deathrattle targets
            console.log("Cleaning up Player board...");
            await this.cleanupBoard(playerBoard, opponentBoard);
            console.log("Cleaning up Opponent board...");
            await this.cleanupBoard(opponentBoard, playerBoard);

            // Check if combat should continue
            if (playerBoard.length === 0 || opponentBoard.length === 0) {
                console.log("One side cleared, ending board combat loop.");
                combatOccurs = false; // Stop the loop
                // Determine direct attack phase based on remaining cards
                if (playerBoard.length > 0) directAttackPhase = 'player';
                else if (opponentBoard.length > 0) directAttackPhase = 'opponent';
            } else {
                // Swap attacker for next turn
                currentPlayerAttacks = !currentPlayerAttacks;
                combatRound++;
                await this.uiManager?.delay(400); // Pause between attack turns
            }
        }

        console.log("Board combat loop finished.");

        // 3. Direct Attack Phase (if applicable)
        if (directAttackPhase === 'player') {
            console.log("Player performs direct attack.");
            await this.performDirectAttack(playerBoard, false); // Player attacks opponent (score)
        } else if (directAttackPhase === 'opponent') {
            console.log("Opponent performs direct attack.");
            await this.performDirectAttack(opponentBoard, true); // Opponent attacks player (sanity)
            // Check if player was defeated by direct attack
            if (this.gameEngine.player.isDefeated()) {
                console.log("Player defeated by direct attack!");
                this.gameEngine.gameState.setGameOver(false); // Player lost
            }
        }

        console.log("--- Combat Phase End ---");
        await this.uiManager?.showCombatEnd?.();
    }

    async performAttackTurn(attackingBoard, defendingBoard, attackerName) {
        // Select attacker (must be able to attack and have > 0 power)
        const possibleAttackers = attackingBoard.filter(c => c.canAttack && c.power > 0);
        if (possibleAttackers.length === 0) {
            console.log(`${attackerName} has no cards ready to attack.`);
            return;
        }
        // Simple random attacker
        const attacker = possibleAttackers[Math.floor(Math.random() * possibleAttackers.length)];

        // Select defender (cannot be stealthed)
        const possibleDefenders = defendingBoard.filter(c => !c.isStealthed);
        if (possibleDefenders.length === 0) {
            console.log(`${attackerName}'s opponent has no valid targets (all stealthed?). ${attacker.project.title} cannot attack.`);
            attacker.attack(); // Still consumes the attack action (loses stealth, sets canAttack=false)
            this.uiManager?.updateCardStats?.(attacker);
            return;
        }
        // Simple random defender
        const defender = possibleDefenders[Math.floor(Math.random() * possibleDefenders.length)];

        console.log(`${attackerName}'s ${attacker.project.title} (${attacker.power}/${attacker.health}) attacks ${defender.project.title} (${defender.power}/${defender.health})`);

        await this.uiManager?.animateAttack?.(attacker, defender); // Visual animation

        // Calculate damage
        const damageToDefender = attacker.power;
        // Retaliation damage only if defender survives the initial hit & has power
        const damageToAttacker = defender.power > 0 ? defender.power : 0;

        // Apply damage to defender
        console.log(`Defender ${defender.project.title} takes ${damageToDefender} damage.`);
        defender.takeDamage(damageToDefender);
        this.uiManager?.updateCardStats?.(defender); // Update defender UI immediately

        // Apply retaliation damage to attacker
        if (damageToAttacker > 0 && !defender.isDestroyed()) {
            console.log(`Attacker ${attacker.project.title} takes ${damageToAttacker} retaliation damage.`);
            attacker.takeDamage(damageToAttacker);
            this.uiManager?.updateCardStats?.(attacker); // Update attacker UI
        } else if (damageToAttacker > 0) {
            console.log(`Attacker ${attacker.project.title} takes no retaliation damage because defender was destroyed or had 0 power.`);
        }

        // Mark attacker as having acted (loses stealth, cannot attack again this *combat phase*)
        // Note: `resetTurn` at the *start* of a player/opponent turn re-enables attacking.
        attacker.attack();
        this.uiManager?.updateCardStats?.(attacker); // Update attacker UI (e.g., remove can-attack indicator)
    }

    /**
     * Removes destroyed cards from a board and triggers their death effects.
     * Recursively calls itself to handle chain reactions, with a safety break.
     * @param {GameCard[]} boardToCheck - The board to clean up.
     * @param {GameCard[]} otherBoard - The opposing board (for deathrattle targeting).
     */
    async cleanupBoard(boardToCheck, otherBoard) {
        if (this.combatSafetyCounter++ > this.MAX_COMBAT_ITERATIONS) {
            console.error("Combat cleanup safety limit reached! Aborting cleanup.");
            return;
        }

        const destroyedCardsThisPass = [];
        const ownerName = boardToCheck === this.gameEngine.getPlayerState().board ? "Player" : "Opponent";
        let boardChanged = false;

        // Iterate backwards for safe removal
        for (let i = boardToCheck.length - 1; i >= 0; i--) {
            const card = boardToCheck[i];
            if (card.isDestroyed()) {
                console.log(`${ownerName}'s ${card.project.title} was destroyed.`);
                // Don't animate here, do it after collecting all destroyed cards for this pass
                const destroyedCard = boardToCheck.splice(i, 1)[0]; // Remove from logical board *before* triggering effects
                destroyedCardsThisPass.push(destroyedCard);
                boardChanged = true;
            }
        }

        // Animate and unregister all destroyed cards together
        for (const deadCard of destroyedCardsThisPass) {
            await this.uiManager?.animateCardDestroyed?.(deadCard);
            this.uiManager?.unregisterCardElement?.(deadCard.id); // Let UIManager handle DOM removal
        }

        // Trigger death effects AFTER removing and animating
        if (destroyedCardsThisPass.length > 0) {
            console.log(`Processing ${destroyedCardsThisPass.length} deathrattle(s) for ${ownerName}...`);
            for (const deadCard of destroyedCardsThisPass) {
                // Pass the *current* state of the other board
                await applyOnDeathEffects(deadCard, otherBoard, this.gameEngine, this.uiManager);
                await this.uiManager?.delay(200); // Small delay for effect clarity
            }

            // After death effects, check BOTH boards again for newly destroyed cards (chain reaction)
            console.log("Checking for chain reactions after deathrattles...");
            await this.cleanupBoard(boardToCheck, otherBoard); // Check self again
            await this.cleanupBoard(otherBoard, boardToCheck); // Check opponent
        }

        // Re-apply auras only if the board state actually changed in this cleanup pass
        if (boardChanged) {
            console.log("Re-applying auras after card destruction/cleanup...");
            applyAuraEffects(this.gameEngine.getPlayerState().board, this.uiManager);
            applyAuraEffects(this.gameEngine.getOpponentState().board, this.uiManager);
        }
    }

    async performDirectAttack(attackingBoard, isOpponentAttacking) {
        if (this.gameEngine.isGameOver()) return; // Don't attack if game ended mid-combat

        let totalDamage = 0;
        const validAttackers = attackingBoard.filter(card => card.power > 0);

        if (validAttackers.length === 0) {
            console.log("Direct attack phase: No cards with power > 0.");
            return;
        }

        validAttackers.forEach(card => {
            totalDamage += card.power;
        });

        if (totalDamage <= 0) return;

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
            // Game over check is handled by the TurnManager after combat resolves
        } else {
            console.log(`Player deals ${totalDamage} direct damage to Opponent.`);
            this.gameEngine.player.addScore(totalDamage); // Add to player score
            this.uiManager?.updatePlayerResources( // Update UI immediately
                this.gameEngine.player.getSanity(),
                this.gameEngine.player.getPatience(),
                this.gameEngine.player.getMaxPatience(),
                this.gameEngine.player.getScore()
            );
            // Opponent defeat condition could be added here if needed
        }
        await this.uiManager?.delay(200); // Short pause after direct attack resolution
    }
}