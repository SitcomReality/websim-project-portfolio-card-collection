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
        let safetyCounter = 0; 
        const MAX_AI_ACTIONS = 15; 

        do {
            playMade = false;
            safetyCounter++; 
            if (safetyCounter > MAX_AI_ACTIONS) {
                console.error("Opponent AI safety break triggered!");
                break;
            }

            const availablePatience = opponent.getPatience();
            const opponentHand = opponent.getHand();
            const opponentBoard = opponent.getBoard();
            const playerBoard = this.gameEngine.getPlayerState().board; 

            const playableCards = opponentHand.filter(card =>
                card && card.canBePlayed(availablePatience) && opponentBoard.length < maxBoardSize
            );

            if (playableCards.length === 0) {
                console.log("Opponent AI: No playable cards this iteration.");
                break; 
            }

            const scoredPlays = playableCards.map(card => ({
                card,
                score: this.scoreCardPlay(card, opponentBoard, playerBoard, availablePatience)
            }));

            scoredPlays.sort((a, b) => b.score - a.score);

            console.log(`Opponent AI: Found ${playableCards.length} potential plays with ${availablePatience} patience. Board size: ${opponentBoard.length}/${maxBoardSize}`);
            console.log("Opponent AI: Scored Plays:", scoredPlays.map(p => `${p.card?.project?.title || 'Unknown Card'}: ${p.score.toFixed(2)}`));


            if (scoredPlays.length > 0) {
                const bestPlay = scoredPlays[0];
                const cardToPlay = bestPlay.card;

                if (!cardToPlay || !cardToPlay.instanceId) {
                    console.error("Opponent AI Error: Selected card or its instanceId is invalid!", cardToPlay);
                    break;
                }

                console.log(`Opponent AI: Attempting to play ${cardToPlay.project.title} (Cost: ${cardToPlay.cost}, Score: ${bestPlay.score.toFixed(2)}, InstanceID: ${cardToPlay.instanceId})`);

                const playSuccess = await opponent.playCard(cardToPlay.instanceId);

                if (playSuccess) {
                    console.log(`Opponent AI: Successfully played ${cardToPlay.project.title}.`);
                    playMade = true; 
                    await this.uiManager?.delay?.(600); 
                } else {
                    console.warn(`Opponent AI: Play failed unexpectedly for ${cardToPlay.project.title} (InstanceID: ${cardToPlay.instanceId}). AI might be stuck or card became unplayable.`);
                    playMade = false;
                    break;
                }
            }
        } while (playMade); 

        console.log("--- Opponent AI: Turn Actions Complete ---");
    }

    scoreCardPlay(card, friendlyBoard, enemyBoard, currentPatience) {
        if (!card) return -Infinity; 

        let score = 0;
        const abilityText = card.abilityText?.toLowerCase() || "";
        const tags = card.tags || [];

        score += card.basePower + card.baseHealth;

        if (card.cost > 0) {
            score += (card.basePower + card.baseHealth) / card.cost * 0.5; 
        } else {
            score += 2; 
        }

        if (abilityText.includes('deal damage') || tags.includes('Test')) { 
             score += 5;
             if (enemyBoard.length > 0) score += 2;
        }
        if (abilityText.includes('draw a card')) {
            score += 4;
        }
        if (abilityText.includes('gain +') || tags.includes('WIP') || tags.includes('Recommended') || tags.includes('Updated')) {
             score += 3;
             if (friendlyBoard.length > 0) score += 2;
        }
        if (abilityText.includes('restore patience')) {
             score += 1;
        }

        if (tags.includes('Complete')) { 
            score += 3;
        }
        if (tags.includes('Abandonware')) { 
            score += 1;
        }

        if (friendlyBoard.length < 2) {
            score += 1;
        }

        if (card.cost === currentPatience && currentPatience > 3) {
            score -= 0.5;
        }

        return score;
    }
}