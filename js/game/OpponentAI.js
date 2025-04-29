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

        let potentialPlays = [];
        let playMade;

        do {
            playMade = false;
            const availablePatience = opponent.getPatience();
            const opponentHand = opponent.getHand(); 
            const opponentBoard = opponent.getBoard(); 

            potentialPlays = opponentHand
                .filter(card => card.canBePlayed(availablePatience) && opponentBoard.length < maxBoardSize)
                .sort((a, b) => a.cost - b.cost); 

            console.log(`Opponent AI: Found ${potentialPlays.length} potential plays with ${availablePatience} patience. Board size: ${opponentBoard.length}/${maxBoardSize}`);

            if (potentialPlays.length > 0) {
                const cardToPlay = potentialPlays[0]; 

                console.log(`Opponent AI: Attempting to play ${cardToPlay.project.title} (Cost: ${cardToPlay.cost})`);

                const playSuccess = await opponent.playCard(cardToPlay.id);

                if (playSuccess) {
                    console.log(`Opponent AI: Successfully played ${cardToPlay.project.title}.`);
                    playMade = true; 
                    await this.uiManager?.delay?.(600); 
                } else {
                    console.warn(`Opponent AI: Play failed unexpectedly for ${cardToPlay.project.title}. AI might be stuck.`);
                    potentialPlays = []; 
                }
            }
        } while (playMade && potentialPlays.length > 0); 

        if (!playMade && potentialPlays.length === 0) { 
             const initialHand = opponent.getHand(); 
             if (initialHand.length > 0) {
                console.log("Opponent AI: Couldn't play any cards this turn (no affordable/space).");
             } else {
                console.log("Opponent AI: No cards in hand to play.");
             }
        }

        console.log("--- Opponent AI: Turn Actions Complete ---");
    }
}