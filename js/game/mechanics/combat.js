import { applyOnDeathEffects } from './abilities.js';
import { applyAuraEffects } from './auras.js'; // Correct import path

export class CombatResolver {
    constructor(gameEngine, uiManager) {
        this.gameEngine = gameEngine;
        this.uiManager = uiManager;
        this.combatSafetyCounter = 0; // Prevent infinite loops in cleanup
        this.MAX_COMBAT_ITERATIONS = 20; // Safety limit
    }

    /** Filters a board for cards that can currently attack */
    getValidAttackers(board) {
        return board.filter(c => c.power > 0 && c.canAttack);
    }

    async resolveCombat() {
        let playerBoard = this.gameEngine.getPlayerState().board; // Get fresh copies inside loop if needed
        let opponentBoard = this.gameEngine.getOpponentState().board;
        this.combatSafetyCounter = 0; // Reset counter for each combat phase

        console.log("--- Combat Phase Start ---");
        await this.uiManager?.showCombatStart?.();
        await this.uiManager?.delay(300);

        let combatRound = 1;
        let combatOccurs = true; // Assume combat happens initially

        // Determine initial attacker (if combat happens)
        // This logic might need refinement if we only want one attack per round later
        let currentPlayerAttacks;
        if (playerBoard.length > 0 && opponentBoard.length > 0) {
             currentPlayerAttacks = playerBoard.length >= opponentBoard.length;
             if (playerBoard.length === opponentBoard.length) {
                 currentPlayerAttacks = Math.random() < 0.5;
             }
        }

        // 2. Attack Loop
        while (combatOccurs) {
            playerBoard = this.gameEngine.getPlayerState().board; // Refresh board state
            opponentBoard = this.gameEngine.getOpponentState().board;

            if (this.combatSafetyCounter++ > this.MAX_COMBAT_ITERATIONS) {
                console.error("Combat safety limit reached! Aborting combat phase.");
                combatOccurs = false; // Break loop
                break;
            }

            const possiblePlayerAttackers = this.getValidAttackers(playerBoard);
            const possibleOpponentAttackers = this.getValidAttackers(opponentBoard);

            // --- Termination Checks ---
            if (possiblePlayerAttackers.length === 0 && possibleOpponentAttackers.length === 0) {
                console.log(`--- Combat Round ${combatRound}: Neither side has attackers ready. Ending combat.`);
                combatOccurs = false; // End the loop
                break;
            }
            if (possiblePlayerAttackers.length === 0 || possibleOpponentAttackers.length === 0) {
                 console.log(`--- Combat Round ${combatRound}: One side has no attackers ready. Ending board combat.`);
                 combatOccurs = false; // End the loop, proceed to direct attack check
                 break;
            }

            console.log(`--- Combat Round ${combatRound} ---`);

             // --- Determine Attacker ---
             // Basic turn-based attacking (can be refined later)
             const attackingBoard = currentPlayerAttacks ? playerBoard : opponentBoard;
             const defendingBoard = currentPlayerAttacks ? opponentBoard : playerBoard;
             const attackerName = currentPlayerAttacks ? 'Player' : 'Opponent';

            // Perform one attack turn
            await this.performAttackTurn(attackingBoard, defendingBoard, attackerName);

            // --- Cleanup (crucial step) ---
            // Cleanup *both* boards after the attack resolves (handles deaths from attack + retaliation)
            console.log("Cleaning up Player board after attack...");
            await this.cleanupBoard(playerBoard, opponentBoard); // Pass other board for deathrattles
            console.log("Cleaning up Opponent board after attack...");
            await this.cleanupBoard(opponentBoard, playerBoard); // Pass other board for deathrattles

            // --- Prepare for next round ---
            // Check board states again *after* cleanup
            playerBoard = this.gameEngine.getPlayerState().board;
            opponentBoard = this.gameEngine.getOpponentState().board;

            // If boards were cleared by the attack/cleanup, end loop
            if (playerBoard.length === 0 || opponentBoard.length === 0) {
                 console.log("One or both boards cleared by combat. Ending board combat loop.");
                 combatOccurs = false;
                 break;
            }

            // Swap attacker for next round
            currentPlayerAttacks = !currentPlayerAttacks;
            combatRound++;
            await this.uiManager?.delay(400); // Pause between attack turns
        } // End while(combatOccurs)

        console.log("Board combat loop finished.");

        // --- Ensure no dead cards remain if we bailed due to safety
        await this.finalCleanupPass();

        // 3. Direct Attack Phase (Check after the loop)
        playerBoard = this.gameEngine.getPlayerState().board; // Refresh board state
        opponentBoard = this.gameEngine.getOpponentState().board;
        const finalPlayerAttackers = this.getValidAttackers(playerBoard);
        const finalOpponentAttackers = this.getValidAttackers(opponentBoard);

        if (finalPlayerAttackers.length > 0 && finalOpponentAttackers.length === 0) {
            console.log("Player has remaining attackers, Opponent does not. Player attacks for Score.");
            await this.performDirectAttack(finalPlayerAttackers, false); // Player attacks opponent (score)
        } else if (finalOpponentAttackers.length > 0 && finalPlayerAttackers.length === 0) {
            console.log("Opponent has remaining attackers, Player does not. Opponent attacks Player (Sanity).");
            await this.performDirectAttack(finalOpponentAttackers, true); // Opponent attacks player (sanity)
            // Check if player was defeated by direct attack
            if (this.gameEngine.player.isDefeated()) {
                console.log("Player defeated by direct attack!");
                this.gameEngine.gameState.setGameOver(false); // Player lost
            }
        } else if (finalPlayerAttackers.length > 0 && finalOpponentAttackers.length > 0) {
             console.log("Both sides still have attackers? Loop should have continued or ended differently.");
             // This case indicates a potential logic flaw in the loop termination or attacker selection
        } else {
            console.log("No direct attack phase needed (both sides have 0 attackers ready or boards are empty).");
        }

        // --- Extra final cleanup after all combat, in case of edge case fails
        await this.finalCleanupPass();

        console.log("--- Combat Phase End ---");
        await this.uiManager?.showCombatEnd?.();
    }

    async performAttackTurn(attackingBoard, defendingBoard, attackerName) {
        // Select attacker (must be able to attack and have > 0 power)
        const possibleAttackers = this.getValidAttackers(attackingBoard);
        if (possibleAttackers.length === 0) {
            console.log(`${attackerName} has no cards ready to attack this round.`);
            return; // Nothing to do this turn
        }
        // Simple random attacker - CAN BE IMPROVED LATER (e.g., highest power)
        const attacker = possibleAttackers[Math.floor(Math.random() * possibleAttackers.length)];

        // Select defender (cannot be stealthed)
        const possibleDefenders = defendingBoard.filter(c => !c.isStealthed);
        if (possibleDefenders.length === 0) {
            console.log(`${attackerName}'s opponent has no valid targets (all stealthed?). ${attacker.project.title} cannot attack.`);
            attacker.attack(); // Still consumes the attack action (loses stealth, sets canAttack=false)
            this.uiManager?.updateCardStats?.(attacker);
            return; // Cannot attack
        }
        // Simple random defender - CAN BE IMPROVED LATER (e.g., prioritize threats)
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
        const defenderDestroyed = defender.takeDamage(damageToDefender, this.gameEngine); // Pass engine for onDamaged
        this.uiManager?.updateCardStats?.(defender); // Update defender UI immediately

        // Apply retaliation damage to attacker only if defender survived and has power
        if (!defenderDestroyed && damageToAttacker > 0) {
            console.log(`Attacker ${attacker.project.title} takes ${damageToAttacker} retaliation damage.`);
            const attackerDestroyed = attacker.takeDamage(damageToAttacker, this.gameEngine); // Pass engine
            this.uiManager?.updateCardStats?.(attacker); // Update attacker UI
        } else if (defenderDestroyed) {
            console.log(`Attacker ${attacker.project.title} takes no retaliation damage because defender was destroyed.`);
        } else {
             console.log(`Attacker ${attacker.project.title} takes no retaliation damage because defender has 0 power.`);
        }

        // Note: Destruction is handled by cleanupBoard after the attack turn completes.
    }

    /**
     * Removes destroyed cards from a board and triggers their death effects.
     * Recursively calls itself to handle chain reactions, with a safety break.
     * @param {GameCard[]} boardToCheck - The board to clean up.
     * @param {GameCard[]} otherBoard - The opposing board (for deathrattle targeting).
     */
    async cleanupBoard(boardToCheck, otherBoard) {
        if (!boardToCheck || !otherBoard) return;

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
            // Detect if card is destroyed AND hasn't triggered a deathrattle yet
            if (
                card &&
                card.isDestroyed() &&
                !card._deathrattleTriggered // New: only trigger once
            ) {
                card._deathrattleTriggered = true;
                console.log(`${ownerName}'s ${card.project.title} (${card.instanceId}) was destroyed (first trigger).`);
                // Remove from logical board *before* triggering effects
                const destroyedCard = boardToCheck.splice(i, 1)[0];
                destroyedCardsThisPass.push(destroyedCard);
                boardChanged = true;
            }
        }

        // Animate and unregister all destroyed cards together *for this pass*
        if (destroyedCardsThisPass.length > 0) {
             console.log(`Animating and unregistering ${destroyedCardsThisPass.length} destroyed card(s) for ${ownerName}.`);
        }
        for (const deadCard of destroyedCardsThisPass) {
            // Animate destruction first
            await this.uiManager?.animateCardDestroyed?.(deadCard); // Pass full card object
            // Unregister the element from the UI Manager *after* animation attempt
            this.uiManager?.unregisterCardElement?.(deadCard.instanceId); // Pass instanceId directly
        }

        // Trigger death effects AFTER removing and animating
        if (destroyedCardsThisPass.length > 0) {
            console.log(`Processing ${destroyedCardsThisPass.length} deathrattle(s) for ${ownerName}...`);
             // Refresh the other board state *before* triggering effects, as it might have changed
             // Use the engine getters which return copies
             const currentOtherBoard = (ownerName === "Player")
                ? this.gameEngine.getOpponentState().board
                : this.gameEngine.getPlayerState().board;

            for (const deadCard of destroyedCardsThisPass) {
                // Pass the *current* state of the other board
                await applyOnDeathEffects(deadCard, currentOtherBoard, this.gameEngine, this.uiManager);
                await this.uiManager?.delay(150); // Small delay between death effects for clarity
            }

            // After death effects, check BOTH boards again for newly destroyed cards (chain reaction)
            console.log("Checking for chain reactions after deathrattles...");
             // Refresh board states *before* recursive call using engine getters
             const currentPlayerBoard = this.gameEngine.getPlayerState().board;
             const currentOpponentBoard = this.gameEngine.getOpponentState().board;

            // Determine which board corresponds to the original boardToCheck and which is the opposing one
             const currentBoardToCheckAgain = (ownerName === "Player") ? currentPlayerBoard : currentOpponentBoard;
             const currentOpposingBoardAgain = (ownerName === "Player") ? currentOpponentBoard : currentPlayerBoard;

            // Need to re-trigger cleanup on both boards potentially
            // Pass the potentially updated boards to the recursive calls
            await this.cleanupBoard(currentBoardToCheckAgain, currentOpposingBoardAgain); // Check self again
            await this.cleanupBoard(currentOpposingBoardAgain, currentBoardToCheckAgain); // Check opponent again

            boardChanged = true; // Ensure auras re-apply if effects happened
        }

        // Re-apply auras only if the board state actually changed in this cleanup pass or recursive calls triggered changes
        if (boardChanged) {
            console.log("Re-applying auras after card destruction/cleanup...");
            applyAuraEffects(this.gameEngine.getPlayerState().board, this.uiManager);
            applyAuraEffects(this.gameEngine.getOpponentState().board, this.uiManager);
            // Update UI immediately after auras are reapplied
             this.uiManager?.updateUI?.(); // Use the central update function
        }
    }

    // FINAL CLEANUP: Run through all boards and force-remove any card with HP < 1, triggering deathrattles ONLY if not already triggered.
    async finalCleanupPass() {
        const boards = [
            { board: this.gameEngine.getPlayerState().board, other: this.gameEngine.getOpponentState().board, owner: "Player" },
            { board: this.gameEngine.getOpponentState().board, other: this.gameEngine.getPlayerState().board, owner: "Opponent" }
        ];

        let foundDead = true, passes = 0;
        while (foundDead && passes < 8) { // Safety to avoid infinite loop here too
            foundDead = false;
            for (const { board, other, owner } of boards) {
                for (let i = board.length - 1; i >= 0; i--) {
                    const card = board[i];
                    if (card && card.health < 1) {
                        // Make sure we do not double-trigger deathrattle
                        if (!card._deathrattleTriggered) {
                            card._deathrattleTriggered = true;
                            console.log(`[FINAL CLEANUP - ${owner}] Triggering final deathrattle for ${card.project.title} (${card.instanceId})`);
                            const destroyedCard = board.splice(i, 1)[0];
                            await this.uiManager?.animateCardDestroyed?.(destroyedCard);
                            this.uiManager?.unregisterCardElement?.(destroyedCard.instanceId);
                            await applyOnDeathEffects(destroyedCard, other, this.gameEngine, this.uiManager);
                            foundDead = true;
                        } else {
                            // Already resolved, just remove it
                            console.log(`[FINAL CLEANUP - ${owner}] Removing already deathrattled card: ${card.project.title} (${card.instanceId})`);
                            board.splice(i, 1);
                            this.uiManager?.unregisterCardElement?.(card.instanceId);
                            foundDead = true;
                        }
                    }
                }
            }
            passes++;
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
        // Filter again for safety, though the calling logic should already do this
        const validAttackers = cardsPerformingDirectAttack.filter(card => card.power > 0);

        if (validAttackers.length === 0) {
            console.log("Direct attack phase: No cards with power > 0 to attack.");
            return;
        }

        validAttackers.forEach(card => {
            totalDamage += card.power;
            // Mark direct attackers as having attacked (can't attack again if combat somehow looped)
            card.attack();
            this.uiManager?.updateCardStats(card);
        });


        if (totalDamage <= 0) return; // Should not happen with filter, but safety check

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
            // Game over check is handled by the TurnManager or the end of resolveCombat
        } else {
            console.log(`Player deals ${totalDamage} direct damage to Opponent.`);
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