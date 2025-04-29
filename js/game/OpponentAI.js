import { applyOnPlayEffects, applyAuraEffects } from './mechanics/abilities.js';

export class OpponentAI {
    constructor(gameEngine, uiManager) {
        this.gameEngine = gameEngine;
        this.uiManager = uiManager;
    }

    async executeTurn() {
        console.log("--- Opponent AI: Starting Turn Actions ---");
        const opponent = this.gameEngine.opponent;
        const maxBoardSize = this.gameEngine.CONFIG.GAME.MAX_BOARD_CARDS;

        let playMade;
        const safetyCounter = 0;
        const MAX_AI_ACTIONS = 15; // Prevent infinite loops if AI logic gets stuck

        do {
            playMade = false;
            if (safetyCounter > MAX_AI_ACTIONS) {
                console.error("Opponent AI safety break triggered!");
                break;
            }

            const availablePatience = opponent.getPatience();
            const opponentHand = opponent.getHand();
            const opponentBoard = opponent.getBoard();
            const playerBoard = this.gameEngine.getPlayerState().board; // Get player board for context

            // Filter for cards that can actually be played
            const playableCards = opponentHand.filter(card =>
                card.canBePlayed(availablePatience) && opponentBoard.length < maxBoardSize
            );

            if (playableCards.length === 0) {
                console.log("Opponent AI: No playable cards this iteration.");
                break; // Exit the loop if no cards can be played
            }

            // Score potential plays
            const scoredPlays = playableCards.map(card => ({
                card,
                score: this.scoreCardPlay(card, opponentBoard, playerBoard, availablePatience)
            }));

            // Sort by score (highest first)
            scoredPlays.sort((a, b) => b.score - a.score);

            console.log(`Opponent AI: Found ${playableCards.length} potential plays with ${availablePatience} patience. Board size: ${opponentBoard.length}/${maxBoardSize}`);
            console.log("Opponent AI: Scored Plays:", scoredPlays.map(p => `${p.card.project.title}: ${p.score.toFixed(2)}`));


            if (scoredPlays.length > 0) {
                const bestPlay = scoredPlays[0];
                const cardToPlay = bestPlay.card;

                console.log(`Opponent AI: Attempting to play ${cardToPlay.project.title} (Cost: ${cardToPlay.cost}, Score: ${bestPlay.score.toFixed(2)})`);

                // Use the instanceId, not the projectId (which is cardToPlay.id or cardToPlay.projectId)
                const playSuccess = await opponent.playCard(cardToPlay.instanceId);

                if (playSuccess) {
                    console.log(`Opponent AI: Successfully played ${cardToPlay.project.title}.`);
                    playMade = true; // Mark that a play was made to potentially loop again
                    await this.uiManager?.delay?.(600); // Pause between AI plays
                } else {
                    console.warn(`Opponent AI: Play failed unexpectedly for ${cardToPlay.project.title}. AI might be stuck or card became unplayable.`);
                    // Stop trying for this turn if a play fails unexpectedly
                    playMade = false;
                    break;
                }
            }
        } while (playMade); // Continue playing if a card was successfully played and loop condition holds

        console.log("--- Opponent AI: Turn Actions Complete ---");
    }

    /**
     * Scores a potential card play based on various factors.
     * Higher score means a more desirable play.
     * @param {GameCard} card - The card to score.
     * @param {GameCard[]} friendlyBoard - The opponent's current board.
     * @param {GameCard[]} enemyBoard - The player's current board.
     * @param {number} currentPatience - Opponent's current patience before playing this card.
     * @returns {number} The calculated score for playing the card.
     */
    scoreCardPlay(card, friendlyBoard, enemyBoard, currentPatience) {
        let score = 0;
        const abilityText = card.abilityText?.toLowerCase() || "";
        const tags = card.tags || [];

        // 1. Base Stat Value
        score += card.basePower + card.baseHealth;

        // 2. Cost Efficiency (Value per Patience) - Less impact than raw stats/effects
        if (card.cost > 0) {
            score += (card.basePower + card.baseHealth) / card.cost * 0.5; // Less weight on efficiency
        } else {
            score += 2; // Small bonus for free cards
        }


        // 3. Immediate Impact & Effects
        // Damage effects are valuable
        if (abilityText.includes('deal damage') || tags.includes('Test')) { // Test has damage deathrattle
             score += 5;
             // Bonus if there are enemy targets
             if (enemyBoard.length > 0) score += 2;
        }
        // Card draw is good
        if (abilityText.includes('draw a card')) {
            score += 4;
        }
        // Board buffs are good
        if (abilityText.includes('gain +') || tags.includes('WIP') || tags.includes('Recommended') || tags.includes('Updated')) {
             score += 3;
             // Bonus if there are other minions to buff
             if (friendlyBoard.length > 0) score += 2;
        }
        // Direct resource gain (patience/sanity - opponent doesn't care much about sanity)
        if (abilityText.includes('restore patience')) {
             score += 1;
        }

        // 4. Defensive Value
        if (tags.includes('Complete')) { // Gain Shield
            score += 3;
        }
        if (tags.includes('Abandonware')) { // Gain Stealth
            score += 1;
        }

        // 5. Board Presence Motivation
        // Slightly prefer playing minions if the board is empty or nearly empty
        if (friendlyBoard.length < 2) {
            score += 1;
        }

        // 6. Situational Adjustments (Example: Avoid overspending)
        // Minor penalty if this play uses *all* remaining patience, maybe save some?
        if (card.cost === currentPatience && currentPatience > 3) {
            score -= 0.5;
        }


        return score;
    }
}