import { applyAuraEffects as applyAuraEffectsUtil } from './auras.js'; // Import specific aura logic

/**
 * Applies effects that trigger when a card is played.
 * @param {GameCard} card - The card that was just played.
 * @param {GameCard[]} friendlyBoard - The current state of the friendly board (including the card just played).
 * @param {GameCard[]} enemyBoard - The current state of the enemy board.
 * @param {GameState} gameState - The current game state.
 * @param {boolean} isPlayerPlaying - True if the player played the card, false if opponent.
 * @param {UIManager} uiManager - The UI manager for visual updates.
 */
export function applyOnPlayEffects(card, friendlyBoard, enemyBoard, gameState, isPlayerPlaying, uiManager) {
    const tags = card.tags || [];
    const otherFriendlyCards = friendlyBoard.filter(c => c.id !== card.id);

    console.log(`Applying OnPlay effects for ${card.project.title} (Player: ${isPlayerPlaying})`);

    // WIP: +1/+1 to random other friendly card
    if (tags.includes('WIP')) {
        if (otherFriendlyCards.length > 0) {
            const target = otherFriendlyCards[Math.floor(Math.random() * otherFriendlyCards.length)];
            console.log(`${card.project.title} (WIP) targets ${target.project.title} for +1/+1.`);
            target.buff(1, 1);
            uiManager?.updateCardStats(target); // Update target card's UI
        } else {
            console.log(`${card.project.title} (WIP) played, but no other friendly cards to buff.`);
        }
    }

    // Complete: Gain Shield
    if (tags.includes('Complete')) {
        card.gainShield();
        uiManager?.updateCardStats(card); // Update self UI for shield
    }

    // Abandonware: Gain Stealth
    if (tags.includes('Abandonware')) {
        card.gainStealth();
        uiManager?.updateCardStats(card); // Update self UI for stealth
    }

    // Recommended: +1 ATK to other friendlies
    if (tags.includes('Recommended')) {
        if (otherFriendlyCards.length > 0) {
            console.log(`${card.project.title} (Recommended) buffs other friendly cards' attack.`);
            otherFriendlyCards.forEach(c => {
                c.buff(1, 0);
                uiManager?.updateCardStats(c); // Update buffed card's UI
            });
        } else {
             console.log(`${card.project.title} (Recommended) played, but no other friendly cards to buff.`);
        }
    }

    // Updated: +1 HP to other friendlies
    if (tags.includes('Updated')) {
         if (otherFriendlyCards.length > 0) {
            console.log(`${card.project.title} (Updated) buffs other friendly cards' health.`);
            otherFriendlyCards.forEach(c => {
                c.buff(0, 1);
                uiManager?.updateCardStats(c); // Update buffed card's UI
            });
        } else {
             console.log(`${card.project.title} (Updated) played, but no other friendly cards to buff.`);
        }
    }

    // Apply Auras after immediate play effects
    console.log("Re-applying auras after OnPlay effect.");
    applyAuraEffectsUtil(friendlyBoard, uiManager); // Apply auras to friendly board
    applyAuraEffectsUtil(enemyBoard, uiManager); // Apply auras to enemy board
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
    console.log(`Applying OnDeath effects for ${card.project.title}`);

    // Test: Deal damage equal to this card's power to a random enemy
    if (tags.includes('Test')) {
        const validTargets = enemyBoard.filter(c => !c.isStealthed); // Can't target stealthed
        if (validTargets.length > 0) {
            const target = validTargets[Math.floor(Math.random() * validTargets.length)];
            const damageDealt = card.power; // Power before stats reset
             if (damageDealt > 0) {
                console.log(`${card.project.title} (Test Deathrattle) dealing ${damageDealt} damage to ${target.project.title}.`);
                // Potential animation before damage?
                await uiManager?.delay(150);
                const targetDestroyed = target.takeDamage(damageDealt);
                uiManager?.updateCardStats(target); // Update target UI

                if (targetDestroyed) {
                     console.log(`${target.project.title} was destroyed by the Test Deathrattle.`);
                     // The combat loop's cleanupBoard should handle removing this newly destroyed card
                     // and triggering *its* death effects in the next pass.
                     await uiManager?.animateCardDestroyed(target); // Animate the target's destruction
                     // We don't remove the target from enemyBoard here; cleanupBoard handles it.
                }
             } else {
                  console.log(`${card.project.title} (Test Deathrattle) triggered, but card had 0 power.`);
             }
        } else {
             console.log(`${card.project.title} (Test Deathrattle) triggered, but no valid enemy targets.`);
        }
        await uiManager?.delay(150); // Pause after effect
    }

    // Add other death effects here...
}

// Moved aura logic to its own file: js/game/mechanics/auras.js
// Exporting the functions from here for compatibility with existing imports
export { applyAuraEffectsUtil as applyAuraEffects };