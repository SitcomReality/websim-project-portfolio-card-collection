/**
 * Applies effects that trigger when a card is played.
 * @param {GameCard} card - The card that was just played.
 * @param {GameCard[]} friendlyBoard - The current state of the friendly board (including the card just played).
 * @param {GameEngine} gameEngine - Reference to the game engine for potential broader actions (like drawing cards).
 */
export function applyOnPlayEffects(card, friendlyBoard, gameEngine) {
    const tags = card.tags || [];
    const otherFriendlyCards = friendlyBoard.filter(c => c.id !== card.id);

    // WIP: +1/+1 to random other friendly card
    if (tags.includes('WIP')) {
        if (otherFriendlyCards.length > 0) {
            const target = otherFriendlyCards[Math.floor(Math.random() * otherFriendlyCards.length)];
            console.log(`${card.project.title} (WIP) targets ${target.project.title} for +1/+1.`);
            target.buff(1, 1);
            // TODO: Need UI update for the target card
        } else {
            console.log(`${card.project.title} (WIP) played, but no other friendly cards to buff.`);
        }
    }

    // Complete: Gain Shield
    if (tags.includes('Complete')) {
        card.gainShield();
        // TODO: Trigger UI update (add shield indicator to the played card)
    }

    // Abandonware: Gain Stealth
    if (tags.includes('Abandonware')) {
        card.gainStealth();
        // TODO: Trigger UI update (add stealth indicator to the played card)
    }

    // Recommended: +1 ATK to other friendlies
    if (tags.includes('Recommended')) {
        if (otherFriendlyCards.length > 0) {
            console.log(`${card.project.title} (Recommended) buffs other friendly cards' attack.`);
            otherFriendlyCards.forEach(c => {
                c.buff(1, 0);
                // TODO: Need UI update for buffed cards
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
                // TODO: Need UI update for buffed cards
            });
        } else {
             console.log(`${card.project.title} (Updated) played, but no other friendly cards to buff.`);
        }
    }

    // Note: Aura effects are applied separately after play effects resolve
}

/**
 * Applies effects that trigger when a card is destroyed.
 * @param {GameCard} card - The card that was just destroyed.
 * @param {GameCard[]} enemyBoard - The current state of the opponent's board.
 * @param {GameEngine} gameEngine - Reference to the game engine.
 */
export function applyOnDeathEffects(card, enemyBoard, gameEngine) {
    const tags = card.tags || [];

    // Test: Deal damage equal to this card's power to a random enemy
    if (tags.includes('Test')) {
        const validTargets = enemyBoard.filter(c => !c.isStealthed); // Can't target stealthed
        if (validTargets.length > 0) {
            const target = validTargets[Math.floor(Math.random() * validTargets.length)];
            // Use the card's power *at the time of death* (before stats become 0)
            // This requires capturing the power before setting health to 0, or passing it.
            // Let's assume the card object still holds its last power value.
            const damageDealt = card.power;
             if (damageDealt > 0) {
                console.log(`${card.project.title} (Test Deathrattle) dealing ${damageDealt} damage to ${target.project.title}.`);
                const targetDestroyed = target.takeDamage(damageDealt);
                // TODO: Need UI update for damage/destruction on the target
                if (targetDestroyed) {
                     console.log(`${target.project.title} was destroyed by the Test Deathrattle.`);
                     // Handle nested death effects if the target also dies. This needs careful handling in the combat loop.
                     // The combat loop should probably handle removing destroyed cards and triggering their effects.
                }
             }
        } else {
             console.log(`${card.project.title} (Test Deathrattle) triggered, but no valid enemy targets.`);
        }
    }
}

/**
 * Calculates and applies aura effects to all cards on a given board.
 * @param {GameCard[]} board - The board (player's or opponent's) whose auras need updating.
 */
export function applyAuraEffects(board) {
    // --- Calculate Aura Sources ---
    // Popular: Count how many 'Popular' cards are on the board
    const popularCardsOnBoard = board.filter(c => c.tags.includes('Popular'));
    const popularAuraSourceCount = popularCardsOnBoard.length;

    // --- Apply Auras to Each Card ---
    board.forEach(card => {
        let auraPowerBonus = 0;
        let auraHealthBonus = 0;

        // Popular Aura: +1/+1 for each OTHER Popular card
        if (card.tags.includes('Popular')) {
            // The bonus is from the *other* popular cards
            const otherPopularCount = popularAuraSourceCount - 1;
            if (otherPopularCount > 0) {
                 auraPowerBonus += otherPopularCount;
                 auraHealthBonus += otherPopularCount;
            }
        }

        // Add other potential auras here...
        // Example: If a card gave "+1 Attack to Tools"
        // if (someOtherCardProvidesToolAura) {
        //     if (card.category === 'Tools') {
        //         auraPowerBonus += 1;
        //     }
        // }

        // Apply the calculated bonuses to the card
        card.applyAuraBuffs(auraPowerBonus, auraHealthBonus);
        // TODO: Trigger UI update for potentially changed power/health/maxHealth on this card
    });
}