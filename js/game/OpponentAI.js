import { applyOnPlayEffects, applyAuraEffects } from './mechanics/abilities.js';

export class OpponentAI {
    constructor(gameEngine, uiManager) {
        this.gameEngine = gameEngine;
        this.uiManager = uiManager;
    }

    async executeTurn() {
        console.log("--- Opponent Turn Start ---");
        const opponentState = this.gameEngine.getOpponentState();
        const hand = opponentState.hand;
        const board = opponentState.board;
        let patience = opponentState.patience;
        const maxBoardSize = this.gameEngine.CONFIG.GAME.MAX_BOARD_CARDS;

        // Simple AI: Play cheapest playable cards first
        let playedCardThisTurn = false;
        let potentialPlays = hand
            .filter(card => card.canBePlayed(patience) && board.length < maxBoardSize)
            .sort((a, b) => a.cost - b.cost); // Sort by cost ascending

        while (potentialPlays.length > 0) {
            const cardToPlay = potentialPlays[0]; // Get the cheapest

            if (cardToPlay.cost <= patience && board.length < maxBoardSize) {
                console.log(`Opponent plays ${cardToPlay.project.title} (Cost: ${cardToPlay.cost})`);

                // Move card from hand to board
                const cardIndex = hand.findIndex(c => c.id === cardToPlay.id);
                const playedCard = hand.splice(cardIndex, 1)[0];
                board.push(playedCard);

                // Deduct cost
                patience -= playedCard.cost;
                this.gameEngine.opponent.patience = patience; // Update engine state

                // Trigger UI update/animation
                await this.uiManager?.animateOpponentPlayCard?.(playedCard);

                // Apply play effects
                applyOnPlayEffects(playedCard, board, this.gameEngine.getPlayerState().board, this.gameEngine.gameState, false);

                // Re-apply auras
                applyAuraEffects(board);
                applyAuraEffects(this.gameEngine.getPlayerState().board);

                playedCardThisTurn = true;

                // Re-evaluate potential plays as board/patience changed
                potentialPlays = hand
                    .filter(card => card.canBePlayed(patience) && board.length < maxBoardSize)
                    .sort((a, b) => a.cost - b.cost);

                await this.uiManager?.delay?.(500); // Pause between plays

            } else {
                break; // Cannot afford or board full
            }
        }

        if (!playedCardThisTurn) {
            console.log("Opponent couldn't play any cards.");
        }

        console.log("--- Opponent Turn End (AI Actions Complete) ---");
    }
}