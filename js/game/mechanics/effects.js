export function applyCardEffects(card, gameEngine) {
    // Handle card abilities based on their descriptions
    const abilityText = card.ability.toLowerCase();
    
    if (abilityText.includes('draw a card')) {
        gameEngine.drawCard();
    }
    
    if (abilityText.includes('restore') && abilityText.includes('sanity')) {
        // Extract number from the ability text (e.g., "Restore 1 Sanity")
        const match = abilityText.match(/restore (\d+) sanity/);
        if (match && match[1]) {
            const amount = parseInt(match[1]);
            gameEngine.healSanity(amount);
        }
    }
    
    if (abilityText.includes('gain') && abilityText.includes('+1/+1')) {
        // Apply +1/+1 buff
        card.buff(1, 1);
    }
    
    // Other ability effects can be added here
}

