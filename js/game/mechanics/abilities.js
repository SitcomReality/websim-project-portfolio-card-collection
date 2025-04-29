import { applyAuraEffects } from './auras.js'; // Import actual aura logic

/**
 * Applies effects that trigger when a card is played. Needs async for potential animations/delays.
 * @param {GameCard} card - The card that was just played.
 * @param {GameCard[]} friendlyBoard - The current state of the friendly board (including the card just played).
 * @param {GameCard[]} enemyBoard - The current state of the enemy board.
 * @param {GameState} gameState - The current game state.
 * @param {boolean} isPlayerPlaying - True if the player played the card, false if opponent.
 * @param {UIManager} uiManager - The UI manager for visual updates.
 * @param {GameEngine} gameEngine - The game engine instance.
 * @returns {Promise<void>}
 */
export async function applyOnPlayEffects(card, friendlyBoard, enemyBoard, gameState, isPlayerPlaying, uiManager, gameEngine) {
    const tags = card.tags || [];
    const otherFriendlyCards = friendlyBoard.filter(c => c.id !== card.id);
    const abilityText = card.abilityText?.toLowerCase() || ""; // Use abilityText property

    console.log(`Applying OnPlay effects for ${card.project.title} (Player: ${isPlayerPlaying})`);
    await uiManager?.delay(100); // Small delay before effect triggers

    // --- Tag-based effects ---
    // WIP: +1/+1 to random other friendly card
    if (tags.includes('WIP')) {
        if (otherFriendlyCards.length > 0) {
            const target = otherFriendlyCards[Math.floor(Math.random() * otherFriendlyCards.length)];
            console.log(`${card.project.title} (WIP) targets ${target.project.title} for +1/+1.`);
            target.buff(1, 1);
            uiManager?.updateCardStats(target); // Update target card's UI
            // Optional: Add visual effect cue
            const targetEl = uiManager?.getCardElement(target);
            targetEl?.classList.add('buffed');
            await uiManager?.delay(300);
            targetEl?.classList.remove('buffed');
        } else {
            console.log(`${card.project.title} (WIP) played, but no other friendly cards to buff.`);
        }
    }

    // Complete: Gain Shield
    if (tags.includes('Complete')) {
        card.gainShield();
        uiManager?.updateCardStats(card); // Update self UI for shield
        await uiManager?.delay(150);
    }

    // Abandonware: Gain Stealth
    if (tags.includes('Abandonware')) {
        card.gainStealth();
        uiManager?.updateCardStats(card); // Update self UI for stealth
        await uiManager?.delay(150);
    }

    // Recommended: +1 ATK to other friendlies
    if (tags.includes('Recommended')) {
        if (otherFriendlyCards.length > 0) {
            console.log(`${card.project.title} (Recommended) buffs other friendly cards' attack.`);
            for (const c of otherFriendlyCards) {
                c.buff(1, 0);
                uiManager?.updateCardStats(c); // Update buffed card's UI
                const targetEl = uiManager?.getCardElement(c);
                targetEl?.classList.add('buffed'); // Add visual cue
                await uiManager?.delay(50); // Stagger effect slightly
                targetEl?.classList.remove('buffed');
            }
        } else {
             console.log(`${card.project.title} (Recommended) played, but no other friendly cards to buff.`);
        }
        await uiManager?.delay(150); // Pause after effect finishes
    }

    // Updated: +1 HP to other friendlies
    if (tags.includes('Updated')) {
         if (otherFriendlyCards.length > 0) {
            console.log(`${card.project.title} (Updated) buffs other friendly cards' health.`);
             for (const c of otherFriendlyCards) {
                c.buff(0, 1);
                uiManager?.updateCardStats(c); // Update buffed card's UI
                const targetEl = uiManager?.getCardElement(c);
                targetEl?.classList.add('buffed'); // Add visual cue
                await uiManager?.delay(50); // Stagger effect slightly
                targetEl?.classList.remove('buffed');
            }
        } else {
             console.log(`${card.project.title} (Updated) played, but no other friendly cards to buff.`);
        }
        await uiManager?.delay(150); // Pause after effect finishes
    }

     // --- Ability text based effects (Simple Parsing) ---
     // Task Management Tool: When played, draw a card.
     if (abilityText.includes('draw a card')) {
        console.log(`${card.project.title} triggers 'Draw a card'.`);
        if (isPlayerPlaying) {
            gameEngine.player.drawCard(); // Player draws
        } else {
            gameEngine.opponent.drawCard(); // Opponent draws
        }
        // UI update will happen via the main game loop or triggered by drawCard itself
        await uiManager?.delay(150);
     }

    // Climate Data Visualization: Restore 1 Sanity when played.
     if (abilityText.includes('restore 1 sanity')) {
         console.log(`${card.project.title} triggers 'Restore 1 Sanity'.`);
         if (isPlayerPlaying) { // Only players have Sanity
             gameEngine.player.healSanity(1);
             // UI update happens centrally via gameplayUpdater or specifically via uiManager
             uiManager?.updatePlayerResources(gameEngine.player.getSanity(), gameEngine.player.getPatience(), gameEngine.player.getMaxPatience(), gameEngine.player.getScore());
             await uiManager?.delay(150);
         }
     }

    // Experimental UI Components: Each time you play another card, gain +1/+1.
    // Note: This is an ongoing effect, not an OnPlay effect.
    // It needs to be handled by a different trigger system (e.g., an observer pattern on card plays).
    // For now, we'll ignore this complex type of effect.


    // --- Re-apply Auras after immediate play effects ---
    // No need to explicitly call here if the playCard method already calls it after applyOnPlayEffects resolves
    // console.log("Re-applying auras after OnPlay effect.");
    // applyAuraEffects(friendlyBoard, uiManager); // Apply auras to friendly board
    // applyAuraEffects(enemyBoard, uiManager); // Apply auras to enemy board
}

/**
 * Applies effects that trigger when a card is destroyed. Needs async for potential animations/delays.
 * @param {GameCard} card - The card that was just destroyed.
 * @param {GameCard[]} enemyBoard - The current state of the opponent's board.
 * @param {GameEngine} gameEngine - Reference to the game engine.
 * @param {UIManager} uiManager - The UI manager for visual updates.
 * @returns {Promise<void>}
 */
export async function applyOnDeathEffects(card, enemyBoard, gameEngine, uiManager) {
    const tags = card.tags || [];
    const abilityText = card.abilityText?.toLowerCase() || "";
    const cardPowerAtDeath = card.power; // Capture power *before* potential aura removal/stat resets

    console.log(`Applying OnDeath effects for ${card.project.title}`);
    await uiManager?.delay(100); // Small delay

    // Test: Deal damage equal to this card's power to a random enemy
    if (tags.includes('Test')) {
        const validTargets = enemyBoard.filter(c => !c.isStealthed); // Can't target stealthed
        if (validTargets.length > 0) {
            const target = validTargets[Math.floor(Math.random() * validTargets.length)];
            const damageDealt = cardPowerAtDeath; // Use captured power

             if (damageDealt > 0) {
                console.log(`${card.project.title} (Test Deathrattle) dealing ${damageDealt} damage to ${target.project.title}.`);
                // Potential animation before damage?
                const sourceEl = uiManager?.getCardElement(card); // Get element even if visually 'destroyed'
                sourceEl?.classList.add('effect-trigger');
                await uiManager?.delay(150);

                const targetDestroyed = target.takeDamage(damageDealt, gameEngine); // Pass engine for onDamaged
                uiManager?.updateCardStats(target); // Update target UI

                // Visual cue for target hit
                const targetEl = uiManager?.getCardElement(target);
                targetEl?.classList.add('hit-by-effect');
                await uiManager?.delay(300);
                targetEl?.classList.remove('hit-by-effect');
                sourceEl?.classList.remove('effect-trigger');


                if (targetDestroyed) {
                     console.log(`${target.project.title} was destroyed by the Test Deathrattle.`);
                     // The combat loop's cleanupBoard should handle removing this newly destroyed card
                     // and triggering *its* death effects in the next pass.
                     // No need to animate destruction here again, cleanupBoard handles it.
                }
             } else {
                  console.log(`${card.project.title} (Test Deathrattle) triggered, but card had 0 power at death.`);
             }
        } else {
             console.log(`${card.project.title} (Test Deathrattle) triggered, but no valid enemy targets.`);
        }
        await uiManager?.delay(150); // Pause after effect
    }

    // Add other death effects here...
}

/**
 * Applies effects that trigger at the end of a turn for cards on the board.
 * @param {GameCard[]} board - The board whose turn is ending.
 * @param {GameCard[]} enemyBoard - The opposing board.
 * @param {GameEngine} gameEngine - Reference to the game engine.
 * @param {UIManager} uiManager - The UI manager for visual updates.
 * @returns {Promise<void>}
 */
export async function applyEndOfTurnEffects(board, enemyBoard, gameEngine, uiManager) {
     if (board.length === 0) return;
     const ownerName = board === gameEngine.getPlayerState().board ? "Player" : "Opponent";
     console.log(`--- Applying End of Turn effects for ${ownerName} ---`);
     await uiManager?.delay(100);

     let effectTriggered = false; // Track if any effect happened for pacing

     for (const card of board) {
        const abilityText = card.abilityText?.toLowerCase() || "";

        // Space Exploration Game: Deal 1 damage to all enemy cards at the end of your turn.
        if (abilityText.includes('deal 1 damage to all enemy cards at the end of your turn')) {
             console.log(`${card.project.title} triggers end of turn effect: Deal 1 damage to all enemies.`);
             effectTriggered = true;
             const validTargets = enemyBoard.filter(c => !c.isStealthed);
             if (validTargets.length > 0) {
                 const sourceEl = uiManager?.getCardElement(card);
                 sourceEl?.classList.add('effect-trigger');
                 await uiManager?.delay(200);

                 for (const target of validTargets) {
                     await uiManager?.delay(50); // Stagger damage slightly
                     const targetEl = uiManager?.getCardElement(target);
                     targetEl?.classList.add('hit-by-effect');

                     const targetDestroyed = target.takeDamage(1, gameEngine); // Pass engine for onDamaged
                     uiManager?.updateCardStats(target);

                     setTimeout(() => targetEl?.classList.remove('hit-by-effect'), 300);

                     // Note: Card destruction is handled by a cleanup phase *after* all end-of-turn effects.
                 }
                 sourceEl?.classList.remove('effect-trigger');
             } else {
                 console.log(`No valid enemy targets for ${card.project.title}'s effect.`);
             }
             await uiManager?.delay(300); // Pause after this card's effect finishes
        }

         // Add other end-of-turn effects here...

     }

     if (effectTriggered) {
         console.log(`--- End of Turn effects finished for ${ownerName} ---`);
     } else {
          console.log(`--- No End of Turn effects triggered for ${ownerName} ---`);
     }

     // Important: Need a cleanup phase after this to handle cards destroyed by these effects
     // This should be handled by the TurnManager after calling triggerEndOfTurnEffects
}

/**
 * Applies effects triggered when a card takes damage but survives. Needs async for potential animations.
 * @param {GameCard} damagedCard - The card that took damage.
 * @param {GameEngine} gameEngine - Reference to the game engine.
 * @param {UIManager} uiManager - The UI manager for visual updates.
 * @returns {Promise<void>}
 */
export async function applyOnDamagedEffects(damagedCard, gameEngine, uiManager) {
     const abilityText = damagedCard.abilityText?.toLowerCase() || "";
     // Determine if the card belongs to the current player or the opponent
     // This is tricky as the damage might happen during opponent's turn combat.
     // Check both boards.
     const isPlayerCard = gameEngine.getPlayerState().board.some(c => c.id === damagedCard.id);
     const isOpponentCard = gameEngine.getOpponentState().board.some(c => c.id === damagedCard.id);

     // Vintage Code Editor: When damaged, restore 1 Patience.
     if (abilityText.includes('when damaged, restore 1 patience')) {
         console.log(`${damagedCard.project.title} triggers 'On Damaged' effect: Restore 1 Patience.`);
         const cardEl = uiManager?.getCardElement(damagedCard);
         cardEl?.classList.add('effect-trigger-heal'); // Add visual cue
         await uiManager?.delay(150); // Small delay for visual

         if (isPlayerCard) {
             gameEngine.player.restorePatience(1);
             uiManager?.updatePlayerResources(gameEngine.player.getSanity(), gameEngine.player.getPatience(), gameEngine.player.getMaxPatience(), gameEngine.player.getScore());
         } else if (isOpponentCard) {
              gameEngine.opponent.restorePatience(1);
              // No direct UI update for opponent patience, but log it.
              console.log(`Opponent Patience restored to ${gameEngine.opponent.getPatience()}`);
         } else {
             console.warn("OnDamaged triggered for a card not on either board?");
         }

         await uiManager?.delay(350); // Hold visual cue
         cardEl?.classList.remove('effect-trigger-heal');
     }

     // Add other on-damaged effects here...
}

// Exporting the function from auras.js remains the same
export { applyAuraEffects };