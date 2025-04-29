/**
 * Calculates and applies ongoing aura effects to all cards on a given board.
 * Needs to be called whenever a card enters or leaves the board, or when effects might change.
 * @param {GameCard[]} board - The board (player's or opponent's) to apply auras to.
 * @param {UIManager} uiManager - The UI manager for visual updates.
 */
export function applyAuraEffects(board, uiManager) {
    if (!board || board.length === 0) {
        // console.log("Applying Aura Effects: Board is empty.");
        return; // No cards to apply auras to or from
    }
    // console.log("Applying Aura Effects to board:", board.map(c => c.project.title));

    // --- Stage 1: Calculate bonuses for each card ---
    // Store calculated bonuses temporarily to avoid affecting calculations for other cards in the same pass.
    const auraBonuses = new Map(); // Map<cardId, { power: number, health: number }>

    board.forEach(card => {
        let totalPowerBonus = 0;
        let totalHealthBonus = 0;
        const otherCards = board.filter(other => other.id !== card.id);

        // --- Calculate bonuses FROM other cards affecting 'card' ---

        // Example: 'Popular' tag grants +1 Attack for each *other* 'Popular' card on the board
        if (card.tags?.includes('Popular')) {
            const popularCount = otherCards.filter(c => c.tags?.includes('Popular')).length;
            totalPowerBonus += popularCount;
             // console.log(`${card.project.title} gets +${popularCount} power from other 'Popular' cards.`);
        }

        // Example: Another aura effect (e.g., "All 'Tools' get +1 Health")
        // if (card.category === 'Tools') {
        //    const auraProviderCount = otherCards.filter(c => c.providesToolAura).length;
        //    totalHealthBonus += auraProviderCount;
        // }

        // --- Store calculated bonuses ---
        auraBonuses.set(card.id, { power: totalPowerBonus, health: totalHealthBonus });
    });

    // --- Stage 2: Apply calculated bonuses ---
    board.forEach(card => {
        const bonuses = auraBonuses.get(card.id) || { power: 0, health: 0 };

        // Check if the aura values actually changed before applying/updating UI
        // This check might need refinement depending on how applyAuraBuffs is implemented
        // For now, assume applyAuraBuffs handles no-change scenarios efficiently.
        // const changed = card.auraPowerBonus !== bonuses.power || card.auraHealthBonus !== bonuses.health;

        // Apply the calculated buffs using the GameCard method
        card.applyAuraBuffs(bonuses.power, bonuses.health);

        // Update the card's visual stats via UI Manager only if necessary (applyAuraBuffs should ideally trigger this)
        // if (changed) {
        uiManager?.updateCardStats(card);
        // }
    });

     // console.log("Aura Effects application complete.");
}