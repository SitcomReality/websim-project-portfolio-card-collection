import { applyOnDeathEffects } from '../abilities.js';
import { applyAuraEffects } from '../auras.js';

/**
 * Handles removing destroyed cards, triggering death effects, and managing chain reactions.
 */
export class BoardCleanup {
    constructor(gameEngine, uiManager) {
        this.gameEngine = gameEngine;
        this.uiManager = uiManager;
        this.MAX_CLEANUP_ITERATIONS = 15; // Safety limit specific to cleanup recursion
    }

    /**
     * Cleans up both player and opponent boards.
     * This is the main entry point called after an attack or effects phase.
     */
    async cleanupBothBoards() {
        let boardChangedInLoop = false;
        let iterations = 0;

        // Run cleanup iteratively until no more changes occur or safety limit hit
        while (iterations < this.MAX_CLEANUP_ITERATIONS) {
            iterations++;
            const playerBoardBefore = [...this.gameEngine.getPlayerState().board]; // Copy before pass
            const opponentBoardBefore = [...this.gameEngine.getOpponentState().board]; // Copy before pass

            // Cleanup player board, passing current opponent board for targeting
            const playerChanged = await this.cleanupSingleBoard(
                this.gameEngine.getPlayerState().board, // Pass live reference to modify
                this.gameEngine.getOpponentState().board, // Pass live reference (read-only for effects)
                "Player"
            );
             // Cleanup opponent board, passing current player board for targeting
            const opponentChanged = await this.cleanupSingleBoard(
                this.gameEngine.getOpponentState().board, // Pass live reference to modify
                this.gameEngine.getPlayerState().board, // Pass live reference (read-only for effects)
                "Opponent"
            );

            // Check if the board state *actually* changed compared to the start of this iteration
            const playerBoardNow = this.gameEngine.getPlayerState().board;
            const opponentBoardNow = this.gameEngine.getOpponentState().board;

            // More robust check: compare instance IDs in order
            const playerIdsBefore = playerBoardBefore.map(c => c?.instanceId);
            const playerIdsNow = playerBoardNow.map(c => c?.instanceId);
            const opponentIdsBefore = opponentBoardBefore.map(c => c?.instanceId);
            const opponentIdsNow = opponentBoardNow.map(c => c?.instanceId);

            const playerStateChanged = playerIdsNow.length !== playerIdsBefore.length || playerIdsNow.some((id, i) => id !== playerIdsBefore[i]);
            const opponentStateChanged = opponentIdsNow.length !== opponentIdsBefore.length || opponentIdsNow.some((id, i) => id !== opponentIdsBefore[i]);

            const stateChangedThisIteration = playerChanged || opponentChanged || playerStateChanged || opponentStateChanged;


            if (!stateChangedThisIteration) {
                 console.log(`Cleanup loop finished after ${iterations} iteration(s).`);
                 break; // No changes, exit loop
            }
             boardChangedInLoop = true; // Mark that a change occurred at some point

            if (iterations === this.MAX_CLEANUP_ITERATIONS) {
                 console.error("Cleanup safety limit reached! Forced exit from cleanup loop.");
            }
        }


        // Re-apply auras only if the board state actually changed at any point during the loop
        if (boardChangedInLoop) {
            console.log("Re-applying auras after cleanup loop completed.");
            applyAuraEffects(this.gameEngine.getPlayerState().board, this.uiManager);
            applyAuraEffects(this.gameEngine.getOpponentState().board, this.uiManager);
            // Update UI immediately after auras are reapplied
             this.uiManager?.updateUI?.(); // Use the central update function
        } else {
             // console.log("No board changes during cleanup loop, skipping final aura application.");
        }
    }


    /**
     * Removes destroyed cards from a single board and triggers their death effects.
     * Returns true if any cards were removed or effects triggered.
     * @param {GameCard[]} boardToClean - The specific board array to modify.
     * @param {GameCard[]} otherBoard - The opposing board (for deathrattle targeting).
     * @param {string} ownerName - "Player" or "Opponent".
     * @returns {Promise<boolean>} True if the board state changed (cards removed/effects triggered).
     */
    async cleanupSingleBoard(boardToClean, otherBoard, ownerName) {
         let boardChanged = false;
         const destroyedCardsThisPass = [];

         // Iterate backwards for safe removal from the live board array
         for (let i = boardToClean.length - 1; i >= 0; i--) {
             const card = boardToClean[i];
             // Detect if card is destroyed AND hasn't triggered a deathrattle yet
             if (
                 card &&
                 card.isDestroyed() &&
                 !card._deathrattleTriggered // Check the flag
             ) {
                 card._deathrattleTriggered = true; // Set the flag immediately
                 console.log(`[Cleanup - ${ownerName}] Found destroyed card: ${card.project.title} (${card.instanceId}).`);
                 // Remove from the actual board array passed by reference
                 const destroyedCard = boardToClean.splice(i, 1)[0];
                 destroyedCardsThisPass.push(destroyedCard);
                 boardChanged = true;
             } else if (card && card.isDestroyed() && card._deathrattleTriggered) {
                 // Card is destroyed but already processed. Should have been removed, but maybe wasn't.
                 // Force remove it now to prevent lingering dead cards.
                 console.warn(`[Cleanup - ${ownerName}] Found lingering destroyed card (already processed): ${card.project.title} (${card.instanceId}). Force removing.`);
                 boardToClean.splice(i, 1);
                 this.uiManager?.unregisterCardElement?.(card.instanceId); // Ensure UI is removed too
                 boardChanged = true; // State changed
             }
         }

         // Animate and unregister all newly destroyed cards together *for this pass*
         if (destroyedCardsThisPass.length > 0) {
              console.log(`[Cleanup - ${ownerName}] Animating/unregistering ${destroyedCardsThisPass.length} newly destroyed card(s).`);
         }
         for (const deadCard of destroyedCardsThisPass) {
             await this.uiManager?.animateCardDestroyed?.(deadCard);
             this.uiManager?.unregisterCardElement?.(deadCard.instanceId);
         }

         // Trigger death effects AFTER removing and animating
         if (destroyedCardsThisPass.length > 0) {
             console.log(`[Cleanup - ${ownerName}] Processing ${destroyedCardsThisPass.length} deathrattle(s)...`);
             // Pass the *current* state of the other board for targeting
             // Get fresh references, as otherBoard might have been modified if called recursively/iteratively
             const currentOtherBoardState = (ownerName === "Player")
                ? this.gameEngine.getOpponentState().board // Get LIVE reference from engine
                : this.gameEngine.getPlayerState().board; // Get LIVE reference from engine

             for (const deadCard of destroyedCardsThisPass) {
                  await applyOnDeathEffects(deadCard, currentOtherBoardState, this.gameEngine, this.uiManager);
                  await this.uiManager?.delay(150); // Small delay between death effects
             }
             boardChanged = true; // Effects were triggered, flag change for loop
         }

         return boardChanged;
    }

    /**
     * A final pass to remove any cards left in a negative health state,
     * typically only needed if the main cleanup loop hits its safety limit.
     * Triggers deathrattles only if the flag wasn't already set.
     */
    async finalCleanupPass() {
        console.log("[FINAL CLEANUP PASS] Checking boards for remaining dead cards...");
        const boards = [
            { boardRef: () => this.gameEngine.getPlayerState().board, otherRef: () => this.gameEngine.getOpponentState().board, owner: "Player" },
            { boardRef: () => this.gameEngine.getOpponentState().board, otherRef: () => this.gameEngine.getPlayerState().board, owner: "Opponent" }
        ];
        let foundDeadThisPass = true;
        let passes = 0;
        let changedOverall = false;

        // Loop the final pass itself in case a final deathrattle causes another death
        while(foundDeadThisPass && passes < 5) { // Add a safety limit here too
             foundDeadThisPass = false;
             passes++;
             console.log(`[FINAL CLEANUP PASS - Iteration ${passes}]`);

             for (const { boardRef, otherRef, owner } of boards) {
                 const board = boardRef(); // Get the current board state reference
                 const other = otherRef(); // Get the current other board state reference

                 for (let i = board.length - 1; i >= 0; i--) {
                     const card = board[i];
                     // Check for health < 1, which covers <= 0 and ensures removal
                     if (card && card.health < 1) {
                         foundDeadThisPass = true; // Found a dead card this pass
                         changedOverall = true; // Mark that a change happened overall

                         const destroyedCard = board.splice(i, 1)[0]; // Remove immediately

                         // Trigger deathrattle ONLY if the flag isn't set
                         if (!destroyedCard._deathrattleTriggered) {
                             destroyedCard._deathrattleTriggered = true; // Set flag
                             console.log(`[FINAL CLEANUP - ${owner}] Triggering missed deathrattle for ${destroyedCard.project.title} (${destroyedCard.instanceId})`);
                             await this.uiManager?.animateCardDestroyed?.(destroyedCard);
                             this.uiManager?.unregisterCardElement?.(destroyedCard.instanceId);
                             await applyOnDeathEffects(destroyedCard, other, this.gameEngine, this.uiManager);
                         } else {
                             // Already triggered, just ensure it's removed visually
                             console.log(`[FINAL CLEANUP - ${owner}] Force removing already processed dead card: ${destroyedCard.project.title} (${destroyedCard.instanceId})`);
                             this.uiManager?.unregisterCardElement?.(destroyedCard.instanceId); // Ensure UI element is gone
                         }
                     }
                 }
             }
        }

        if (passes === 5 && foundDeadThisPass) {
            console.error("[FINAL CLEANUP PASS] Safety limit reached during final pass iterations!");
        }

        if (changedOverall) {
             console.log("[FINAL CLEANUP PASS] Applying auras after forced removals/effects.");
             applyAuraEffects(this.gameEngine.getPlayerState().board, this.uiManager);
             applyAuraEffects(this.gameEngine.getOpponentState().board, this.uiManager);
             this.uiManager?.updateUI?.();
        } else {
            console.log("[FINAL CLEANUP PASS] No remaining dead cards found or processed.");
        }
    }
}