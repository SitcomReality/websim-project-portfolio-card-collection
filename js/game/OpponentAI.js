import { applyOnPlayEffects, applyAuraEffects } from './mechanics/abilities.js'; 

export class OpponentAI {
    constructor(gameEngine, uiManager) {
        this.gameEngine = gameEngine;
        this.uiManager = uiManager;
    }

    async executeTurn() {
        console.log("--- Opponent AI: Starting Turn Actions ---");
        const opponent = this.gameEngine.opponent; 
        const playerBoard = this.gameEngine.getPlayerState().board; 
        const gameState = this.gameEngine.gameState; 
        const maxBoardSize = this.gameEngine.CONFIG.GAME.MAX_BOARD_CARDS;

        let availablePatience = opponent.getPatience();
        let opponentHand = opponent.getHand(); 
        let opponentBoard = opponent.getBoard(); 
        let playedCardThisTurn = false;

        let potentialPlays = opponentHand
            .filter(card => card.canBePlayed(availablePatience) && opponentBoard.length < maxBoardSize)
            .sort((a, b) => a.cost - b.cost); 

        console.log(`Opponent AI: Found ${potentialPlays.length} potential plays with ${availablePatience} patience.`);

        while (potentialPlays.length > 0) {
            const cardToPlay = potentialPlays[0]; 

            console.log(`Opponent AI: Attempting to play ${cardToPlay.project.title} (Cost: ${cardToPlay.cost})`);

            const playSuccess = await opponent.playCard(cardToPlay.id);

            if (playSuccess) {
                console.log(`Opponent AI: Successfully played ${cardToPlay.project.title}.`);
                playedCardThisTurn = true;

                availablePatience = opponent.getPatience(); 
                opponentHand = opponent.getHand(); 
                opponentBoard = opponent.getBoard(); 

                potentialPlays = opponentHand
                    .filter(card => card.canBePlayed(availablePatience) && opponentBoard.length < maxBoardSize)
                    .sort((a, b) => a.cost - b.cost);

                await this.uiManager?.delay?.(600); 

            } else {
                 console.warn(`Opponent AI: Play failed for ${cardToPlay.project.title}. Removing from potential plays.`);
                 potentialPlays.shift();
            }
        }

        if (!playedCardThisTurn) {
            console.log("Opponent AI: Couldn't play any cards this turn.");
        }

        console.log("--- Opponent AI: Turn Actions Complete ---");
    }
}