import { Card } from './Card.js'; // Visual Card component
import { CONFIG } from '../config/constants.js';

export class GameplayRenderer {
    constructor(uiManager, playerBoardElement, opponentBoardElement, playerHandElement, gameplayController) {
        this.uiManager = uiManager;
        this.playerBoardElement = playerBoardElement;
        this.opponentBoardElement = opponentBoardElement;
        this.playerHandElement = playerHandElement;
        this.gameplayController = gameplayController; // To get the bound click handler

        // Ensure elements exist
        if (!this.playerBoardElement || !this.opponentBoardElement || !this.playerHandElement) {
            console.error("GameplayRenderer: Critical elements not found in DOM!");
            // Potentially throw an error or set an invalid state
        }
    }

    // Render a board (player or opponent)
    renderBoard(boardCards, isOpponent) {
        const boardElement = isOpponent ? this.opponentBoardElement : this.playerBoardElement;
        if (!boardElement) {
             console.error(`RenderBoard failed: ${isOpponent ? 'Opponent' : 'Player'} boardElement is null.`);
             return;
        }
         if (!Array.isArray(boardCards)) {
             console.error("RenderBoard failed: boardCards is not an array.", boardCards);
             boardCards = []; // Attempt to recover
         }

        const currentCardIdsOnBoard = new Set(boardCards.map(c => c.id));
        const elementsToRemove = [];

        // Identify elements to remove
        boardElement.querySelectorAll('.card[data-card-id]').forEach(el => {
            const cardId = el.dataset.cardId;
            if (!currentCardIdsOnBoard.has(cardId)) {
                elementsToRemove.push(el);
            }
        });

        // Remove elements that are no longer in the logical board state
        elementsToRemove.forEach(el => {
            console.log(`Removing stale card ${el.dataset.cardId} from ${isOpponent ? 'opponent' : 'player'} board UI.`);
             if (this.uiManager.cardElements.has(el.dataset.cardId)) {
                 this.uiManager.unregisterCardElement(el.dataset.cardId);
             } else if (el.parentNode) {
                 el.parentNode.removeChild(el);
             }
        });

        // Add or update cards
        boardCards.forEach(gameCard => {
            let cardElement = boardElement.querySelector(`[data-card-id="${gameCard.id}"]`);

            if (!cardElement) {
                const existingElement = this.uiManager.cardElements.get(gameCard.id);
                if (existingElement && existingElement.parentElement !== boardElement) {
                     console.log(`Moving card ${gameCard.id} to ${isOpponent ? 'opponent' : 'player'} board.`);
                     existingElement.parentElement.removeChild(existingElement);
                     cardElement = existingElement;
                     cardElement.className = 'card gameplay-card board-card card-small game-card-active'; // Reset classes
                     // Remove hand listener if it exists
                     cardElement.removeEventListener('click', this.gameplayController.boundPlayCardHandler);
                     boardElement.appendChild(cardElement);
                } else if (!existingElement) {
                     console.log(`Rendering new card ${gameCard.id} to ${isOpponent ? 'opponent' : 'player'} board.`);
                     const cardComponent = new Card(gameCard.project, true);
                     cardElement = cardComponent.createCardElement();
                     cardElement.classList.add('gameplay-card', 'board-card', 'card-small', 'game-card-active');
                     this.uiManager.registerCardElement(gameCard.id, cardElement);
                     boardElement.appendChild(cardElement);
                } else {
                    cardElement = existingElement;
                }
            }

            this.updateCardElement(cardElement, gameCard, false); // Update visuals, isHandCard=false
        });
    }

    // Render the player's hand
    renderHand(handCards) {
         if (!this.playerHandElement) {
             console.error("RenderHand failed: playerHandElement is null.");
             return;
         }
          if (!Array.isArray(handCards)) {
             console.error("RenderHand failed: handCards is not an array.", handCards);
             handCards = []; // Attempt to recover
         }

        const currentCardIdsInHand = new Set(handCards.map(c => c.id));
        const elementsToRemove = [];
        const existingElements = new Map();

        // Identify elements to remove or keep
        this.playerHandElement.querySelectorAll('.card[data-card-id]').forEach(el => {
            const cardId = el.dataset.cardId;
            if (!currentCardIdsInHand.has(cardId)) {
                elementsToRemove.push(el);
            } else {
                existingElements.set(cardId, el);
            }
        });

        // Remove elements no longer in hand
        elementsToRemove.forEach(el => {
             console.log(`Removing stale card ${el.dataset.cardId} from hand UI.`);
              if (this.uiManager.cardElements.has(el.dataset.cardId)) {
                 this.uiManager.unregisterCardElement(el.dataset.cardId);
             } else if (el.parentNode) {
                 el.parentNode.removeChild(el);
             }
        });

        // Add or update cards
        handCards.forEach(gameCard => {
            let cardElement = existingElements.get(gameCard.id);

            if (!cardElement) {
                console.log(`Rendering new card ${gameCard.id} to hand.`);
                const cardComponent = new Card(gameCard.project, true);
                cardElement = cardComponent.createCardElement();
                cardElement.classList.add('gameplay-card', 'hand-card', 'card-small', 'game-card-active');
                this.uiManager.registerCardElement(gameCard.id, cardElement);
                this.playerHandElement.appendChild(cardElement);

                // Add play card interaction ONLY to hand cards
                cardElement.removeEventListener('click', this.gameplayController.boundPlayCardHandler);
                // Use the controller's bound handler
                this.gameplayController.boundPlayCardHandler = this.gameplayController.handlePlayCardClick.bind(this.gameplayController, gameCard.id);
                cardElement.addEventListener('click', this.gameplayController.boundPlayCardHandler);
            }

             this.updateCardElement(cardElement, gameCard, true); // Update visuals, isHandCard=true
        });
    }

    // Update individual card element visuals
    updateCardElement(cardElement, gameCard, isHandCard) {
        if (!cardElement || !gameCard) return; // Safety check

        cardElement.dataset.cardId = gameCard.id; // Ensure ID is set

        const powerEl = cardElement.querySelector('.card-power');
        const healthEl = cardElement.querySelector('.card-health');
        const costEl = cardElement.querySelector('.card-cost');

        if (powerEl) powerEl.textContent = gameCard.power;
        if (healthEl) healthEl.textContent = gameCard.health;
        if (costEl) costEl.textContent = gameCard.cost;

        // Update status indicators
        cardElement.classList.toggle('has-shield', !!gameCard.hasShield);
        cardElement.classList.toggle('is-stealthed', !!gameCard.isStealthed);
        cardElement.classList.toggle('can-attack', !!gameCard.canAttack && gameCard.power > 0 && !isHandCard); // Only show can-attack on board

        // Indicate if card is playable (only relevant for hand cards)
        if (isHandCard) {
            const playerState = this.gameplayController.gameEngine.getPlayerState(); // Access engine via controller
            const gameState = this.gameplayController.gameEngine.getGameState();
            const isPlayable = gameCard.canBePlayed(playerState.patience)
                               && playerState.board.length < CONFIG.GAME.MAX_BOARD_CARDS
                               && gameState.isPlayerTurn
                               && !gameState.gameOver;
            cardElement.classList.toggle('is-playable', isPlayable);
        } else {
            cardElement.classList.remove('is-playable');
        }
    }
}