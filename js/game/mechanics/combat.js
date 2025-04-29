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
        this.combatSafetyCounter = 0; // Reset counter for each combat phase
        console.log("--- Combat Phase Start ---");
        await this.uiManager?.showCombatStart?.();
        await this.uiManager?.delay(300);

        let playerBoard = this.gameEngine.getPlayerState().board;
        let opponentBoard = this.gameEngine.getOpponentState().board;

        // --- Board vs Board Combat ---
        let combatOccurs = playerBoard.length > 0 && opponentBoard.length > 0;
        if (combatOccurs) {
            // Determine who attacks first (more cards or random if tied)
             let currentPlayerAttacks;
             if (playerBoard.length !== opponentBoard.length) {
                 currentPlayerAttacks = playerBoard.length > opponentBoard.length;
             } else {
                 currentPlayerAttacks = Math.random() < 0.5;
             }
             console.log(`Board Combat starts. ${currentPlayerAttacks ? 'Player' : 'Opponent'} attacks first.`);


            let combatRound = 1;
            let attackerCouldAct, defenderCouldAct; // Track if sides can attack

            do {
                if (this.combatSafetyCounter++ > this.MAX_COMBAT_ITERATIONS) {
                    console.error("Combat safety limit reached! Aborting combat phase.");
                    break;
                }

                // Refresh board states in case cleanup removed cards
                playerBoard = this.gameEngine.getPlayerState().board;
                opponentBoard = this.gameEngine.getOpponentState().board;

                // Check if combat should continue
                if (playerBoard.length === 0 || opponentBoard.length === 0) {
                     console.log("One side cleared during combat loop.");
                     combatOccurs = false;
                     break;
                }

                const attackingBoard = currentPlayerAttacks ? playerBoard : opponentBoard;
                const defendingBoard = currentPlayerAttacks ? opponentBoard : playerBoard;
                const attackerName = currentPlayerAttacks ? 'Player' : 'Opponent';

                console.log(`--- Combat Round ${combatRound} (${attackerName} attacks) ---`);

                // Perform one attack turn, check if any attack was possible
                const attackPerformed = await this.performAttackTurn(attackingBoard, defendingBoard, attackerName);

                // Update board state after potential attacks and damage
                playerBoard = this.gameEngine.getPlayerState().board;
                opponentBoard = this.gameEngine.getOpponentState().board;

                // Cleanup *both* boards after the attack resolves (handles retaliation deaths)
                console.log("Cleaning up Player board...");
                await this.cleanupBoard(playerBoard, opponentBoard);
                console.log("Cleaning up Opponent board...");
                await this.cleanupBoard(opponentBoard, playerBoard);

                 // Refresh board states *again* after cleanup
                playerBoard = this.gameEngine.getPlayerState().board;
                opponentBoard = this.gameEngine.getOpponentState().board;

                // Check if combat should end (empty boards or no one can attack)
                if (playerBoard.length === 0 || opponentBoard.length === 0) {
                     console.log("One side cleared after cleanup.");
                     combatOccurs = false;
                     break;
                }

                // Check if *anyone* can still attack on *either* side
                attackerCouldAct = playerBoard.some(c => c.canAttack && c.power > 0);
                defenderCouldAct = opponentBoard.some(c => c.canAttack && c.power > 0);

                if (!attackerCouldAct && !defenderCouldAct) {
                     console.log("No cards on either side can attack. Ending board combat.");
                     combatOccurs = false;
                     break;
                }

                // Swap attacker for next iteration
                currentPlayerAttacks = !currentPlayerAttacks;
                combatRound++;
                await this.uiManager?.delay(400); // Pause between attack turns

            } while (combatOccurs); // Loop while boards have cards and someone can potentially act

            console.log("Board combat loop finished.");
        } else {
            console.log("Skipping board combat (one or both sides empty initially).")
        }


        // --- Direct Attack Phase ---
        // Refresh final board states after all board combat and cleanup
        playerBoard = this.gameEngine.getPlayerState().board;
        opponentBoard = this.gameEngine.getOpponentState().board;

        if (playerBoard.length > 0 && opponentBoard.length === 0) {
            console.log("Player performs direct attack.");
            await this.performDirectAttack(playerBoard, false); // Player attacks opponent (score)
        } else if (opponentBoard.length > 0 && playerBoard.length === 0) {
            console.log("Opponent performs direct attack.");
            await this.performDirectAttack(opponentBoard, true); // Opponent attacks player (sanity)
        } else if (playerBoard.length > 0 && opponentBoard.length > 0) {
            console.log("Direct attack skipped: Both sides still have cards after board combat.");
        } else {
            console.log("Direct attack skipped: Both boards empty.");
        }

        console.log("--- Combat Phase End ---");
        await this.uiManager?.showCombatEnd?.();

        // Check game over AFTER combat and potential direct attacks
        if (this.gameEngine.player.isDefeated()) {
            console.log("Player defeated after combat phase!");
            this.gameEngine.gameState.setGameOver(false); // Player lost
             this.turnManager?.handleGameOver(); // Ensure game over is handled if triggered here
        }
    }

    /**
     * Executes one side's attack turn during board combat.
     * Finds one valid attacker and one valid defender and performs the attack.
     * Returns true if an attack was made, false otherwise.
     */
    async performAttackTurn(attackingBoard, defendingBoard, attackerName) {
        // Select attacker (must be able to attack and have > 0 power)
        const possibleAttackers = attackingBoard.filter(c => c.canAttack && c.power > 0);
        if (possibleAttackers.length === 0) {
            console.log(`${attackerName} has no cards ready to attack this turn.`);
            return false; // No attack performed
        }
        // Simple random attacker
        const attacker = possibleAttackers[Math.floor(Math.random() * possibleAttackers.length)];

        // Select defender (cannot be stealthed)
        const possibleDefenders = defendingBoard.filter(c => !c.isStealthed);
        if (possibleDefenders.length === 0) {
            console.log(`${attackerName}'s opponent has no valid targets (all stealthed?). ${attacker.project.title} cannot attack.`);
            attacker.attack(); // Still consumes the attack action (loses stealth, sets canAttack=false)
            this.uiManager?.updateCardStats?.(attacker);
            return false; // No attack performed
        }
        // Simple random defender
        const defender = possibleDefenders[Math.floor(Math.random() * possibleDefenders.length)];

        console.log(`${attackerName}'s ${attacker.project.title} (${attacker.power}/${attacker.health}) attacks ${defender.project.title} (${defender.power}/${defender.health})`);

        await this.uiManager?.animateAttack?.(attacker, defender); // Visual animation

        // Calculate damage
        const damageToDefender = attacker.power;
        const damageToAttacker = defender.power > 0 ? defender.power : 0; // Retaliation only if defender has power

        // Apply damage to defender
        console.log(`Defender ${defender.project.title} takes ${damageToDefender} damage.`);
        const defenderDestroyed = defender.takeDamage(damageToDefender, this.gameEngine); // Pass engine for OnDamaged
        this.uiManager?.updateCardStats?.(defender); // Update defender UI immediately

        // Apply retaliation damage to attacker only if defender survived and has power
        if (damageToAttacker > 0 && !defenderDestroyed) {
            console.log(`Attacker ${attacker.project.title} takes ${damageToAttacker} retaliation damage.`);
            attacker.takeDamage(damageToAttacker, this.gameEngine); // Pass engine for OnDamaged
            this.uiManager?.updateCardStats?.(attacker); // Update attacker UI
        } else {
            console.log(`Attacker ${attacker.project.title} takes no retaliation damage.`);
        }

        // Mark attacker as having acted this turn (loses stealth, cannot attack again this *combat phase*)
        attacker.attack();
        this.uiManager?.updateCardStats?.(attacker); // Update attacker UI (e.g., remove can-attack indicator)

        return true; // An attack was made
    }

    /**
     * Removes destroyed cards from a board and triggers their death effects.
     * Recursively calls itself to handle chain reactions, with a safety break.
     * @param {GameCard[]} boardToCheck - The board to clean up.
     * @param {GameCard[]} otherBoard - The opposing board (for deathrattle targeting). Needs to be the *live* reference.
     */
    async cleanupBoard(boardToCheck, otherBoard) { // otherBoard should be the live reference
        if (this.combatSafetyCounter++ > this.MAX_COMBAT_ITERATIONS) {
            console.error("Combat cleanup safety limit reached! Aborting cleanup.");
            return;
        }

        const destroyedCardsThisPass = [];
        let boardChanged = false;

        // Determine owner name based on the *reference* passed
        const isPlayerBoard = boardToCheck === this.gameEngine.player.board; // Check reference equality
        const ownerName = isPlayerBoard ? "Player" : "Opponent";

        // Iterate backwards for safe removal *from the live board reference*
        for (let i = boardToCheck.length - 1; i >= 0; i--) {
            const card = boardToCheck[i];
            if (card.isDestroyed()) {
                console.log(`${ownerName}'s ${card.project.title} was destroyed.`);
                const destroyedCard = boardToCheck.splice(i, 1)[0]; // Remove from logical board
                destroyedCardsThisPass.push(destroyedCard);
                boardChanged = true;
            }
        }

        // Animate and unregister all destroyed cards together
        for (const deadCard of destroyedCardsThisPass) {
            await this.uiManager?.animateCardDestroyed?.(deadCard);
            this.uiManager?.unregisterCardElement?.(deadCard.id);
        }

        // Trigger death effects AFTER removing and animating
        if (destroyedCardsThisPass.length > 0) {
             // Get the *current* state of the other board for targeting
            const currentOtherBoardState = isPlayerBoard ? this.gameEngine.opponent.board : this.gameEngine.player.board;
            console.log(`Processing ${destroyedCardsThisPass.length} deathrattle(s) for ${ownerName}... Targeting ${isPlayerBoard ? "Opponent" : "Player"}'s board.`);

            for (const deadCard of destroyedCardsThisPass) {
                await applyOnDeathEffects(deadCard, currentOtherBoardState, this.gameEngine, this.uiManager);
                await this.uiManager?.delay(200); // Small delay for effect clarity
            }

            // After death effects, check BOTH boards again for newly destroyed cards (chain reaction)
            // Pass the correct live references for the recursive calls
            const playerBoardLive = this.gameEngine.player.board;
            const opponentBoardLive = this.gameEngine.opponent.board;
            console.log("Checking for chain reactions after deathrattles...");
            await this.cleanupBoard(playerBoardLive, opponentBoardLive); // Check player board
            await this.cleanupBoard(opponentBoardLive, playerBoardLive); // Check opponent board
        }

        // Re-apply auras only if the board state actually changed in this cleanup pass
        if (boardChanged) {
            console.log("Re-applying auras after card destruction/cleanup...");
            applyAuraEffects(this.gameEngine.player.board, this.uiManager);
            applyAuraEffects(this.gameEngine.opponent.board, this.uiManager);
        }
    }

    /**
     * Handles the phase where one side attacks the opponent directly.
     * @param {GameCard[]} attackingBoard - The board of the attacker.
     * @param {boolean} isOpponentAttacking - True if the opponent is attacking the player.
     */
    async performDirectAttack(attackingBoard, isOpponentAttacking) {
        if (this.gameEngine.isGameOver()) return; // Don't attack if game ended mid-combat

        let totalDamage = 0;
        // Sum power of ALL cards currently on the board for the direct attack
        attackingBoard.forEach(card => {
            totalDamage += card.power;
        });

        if (totalDamage <= 0) {
             console.log("Direct attack phase: Total attack power is 0.");
             return;
        }

        await this.uiManager?.animateDirectAttack?.(attackingBoard, isOpponentAttacking);

        if (isOpponentAttacking) {
            console.log(`Opponent deals ${totalDamage} direct damage to Player.`);
            this.gameEngine.player.takeDamage(totalDamage); // Damage player sanity
            this.uiManager?.updatePlayerResources( // Update UI immediately
                this.gameEngine.player.getSanity(),
                this.gameEngine.player.getPatience(),
                this.gameEngine.player.getMaxPatience(),
                this.gameEngine.player.getScore()
            );
            // Game over check is handled by the main resolveCombat function after this resolves
        } else {
            console.log(`Player deals ${totalDamage} direct damage to Opponent, gaining Score.`);
            this.gameEngine.player.addScore(totalDamage); // Add to player score
            this.uiManager?.updatePlayerResources( // Update UI immediately
                this.gameEngine.player.getSanity(),
                this.gameEngine.player.getPatience(),
                this.gameEngine.player.getMaxPatience(),
                this.gameEngine.player.getScore()
            );
            // Opponent defeat condition could be added here if needed (e.g., based on score)
        }
        await this.uiManager?.delay(300); // Short pause after direct attack resolution
    }
}