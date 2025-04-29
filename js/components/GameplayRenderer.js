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

        // --- Use instanceId ---
        const currentCardInstanceIdsOnBoard = new Set(boardCards.map(c => c.instanceId));
        const elementsToRemove = [];

        // Identify elements to remove
        boardElement.querySelectorAll('.card[data-card-instance-id]').forEach(el => {
            const instanceId = el.dataset.cardInstanceId;
            if (!currentCardInstanceIdsOnBoard.has(instanceId)) {
                elementsToRemove.push(el);
            }
        });

        // Remove elements that are no longer in the logical board state
        elementsToRemove.forEach(el => {
            const instanceId = el.dataset.cardInstanceId;
            console.log(`Removing stale card ${instanceId} from ${isOpponent ? 'opponent' : 'player'} board UI.`);
             if (this.uiManager.cardElements.has(instanceId)) {
                 this.uiManager.unregisterCardElement(instanceId); // Use instanceId
             } else if (el.parentNode) {
                 // Element might already be removed if unregisterCardElement was called elsewhere
                 console.warn(`Stale card element for ${instanceId} found in DOM but not in UIManager map.`);
                 el.parentNode.removeChild(el);
             }
        });

        // Add or update cards
        boardCards.forEach(gameCard => {
            if (!gameCard || !gameCard.instanceId) {
                console.error("RenderBoard error: Invalid gameCard data received.", gameCard);
                return; // Skip invalid card data
            }
            const instanceId = gameCard.instanceId;
            let cardElement = boardElement.querySelector(`[data-card-instance-id="${instanceId}"]`);

            if (!cardElement) {
                // Check if the element exists in the UI manager (maybe moved from hand)
                const existingElement = this.uiManager.cardElements.get(instanceId);
                if (existingElement && existingElement.parentElement !== boardElement) {
                     console.log(`Moving card ${instanceId} to ${isOpponent ? 'opponent' : 'player'} board.`);
                     // Remove from previous parent IF it has one
                     if(existingElement.parentElement) {
                         existingElement.parentElement.removeChild(existingElement);
                     }
                     cardElement = existingElement;
                     // Reset classes for board placement
                     cardElement.className = 'card gameplay-card board-card card-small game-card-active';
                     boardElement.appendChild(cardElement);
                } else if (!existingElement) {
                     // Card is completely new to the board
                     console.log(`Rendering new card ${instanceId} to ${isOpponent ? 'opponent' : 'player'} board.`);
                     const cardComponent = new Card(gameCard.project, true); // Project data needed for visual card
                     cardElement = cardComponent.createCardElement();
                     cardElement.classList.add('gameplay-card', 'board-card', 'card-small', 'game-card-active');
                     this.uiManager.registerCardElement(instanceId, cardElement); // Register with instanceId
                     boardElement.appendChild(cardElement);
                } else {
                    cardElement = existingElement; // Card element already exists on this board
                }
            }

            // Always update visuals, including removing/adding click listeners if needed
            this.updateCardElement(cardElement, gameCard, false); // isHandCard=false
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

        // --- Use instanceId ---
        const currentCardInstanceIdsInHand = new Set(handCards.map(c => c.instanceId));
        const elementsToRemove = [];
        const existingElements = new Map();

        // Identify elements to remove or keep
        this.playerHandElement.querySelectorAll('.card[data-card-instance-id]').forEach(el => {
            const instanceId = el.dataset.cardInstanceId;
            if (!currentCardInstanceIdsInHand.has(instanceId)) {
                elementsToRemove.push(el);
            } else {
                existingElements.set(instanceId, el);
            }
        });

        // Remove elements no longer in hand
        elementsToRemove.forEach(el => {
             const instanceId = el.dataset.cardInstanceId;
             console.log(`Removing stale card ${instanceId} from hand UI.`);
              if (this.uiManager.cardElements.has(instanceId)) {
                 this.uiManager.unregisterCardElement(instanceId); // Use instanceId
             } else if (el.parentNode) {
                  console.warn(`Stale card element for ${instanceId} found in DOM but not in UIManager map.`);
                  el.parentNode.removeChild(el);
             }
        });

        // Add or update cards
        handCards.forEach(gameCard => {
             if (!gameCard || !gameCard.instanceId) {
                console.error("RenderHand error: Invalid gameCard data received.", gameCard);
                return; // Skip invalid card data
            }
            const instanceId = gameCard.instanceId;
            let cardElement = existingElements.get(instanceId);

            if (!cardElement) {
                console.log(`Rendering new card ${instanceId} to hand.`);
                const cardComponent = new Card(gameCard.project, true); // Project data needed for visual card
                cardElement = cardComponent.createCardElement();
                cardElement.classList.add('gameplay-card', 'hand-card', 'card-small', 'game-card-active');
                this.uiManager.registerCardElement(instanceId, cardElement); // Register with instanceId
                this.playerHandElement.appendChild(cardElement);
            }

             // Always update visuals, including click listener logic
             this.updateCardElement(cardElement, gameCard, true); // isHandCard=true
        });
    }

    // Update individual card element visuals and interactions
    updateCardElement(cardElement, gameCard, isHandCard) {
        if (!cardElement || !gameCard || !gameCard.instanceId) {
             console.error("updateCardElement error: Invalid cardElement or gameCard data", cardElement, gameCard);
             return;
        }

        cardElement.dataset.cardInstanceId = gameCard.instanceId;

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

        // --- Click Listener Management ---
        // Always remove any previously attached click handler for this element instance
        if (cardElement.__boundPlayCardHandler__) {
            cardElement.removeEventListener('click', cardElement.__boundPlayCardHandler__);
            delete cardElement.__boundPlayCardHandler__; // Clean up the stored reference
        }
        cardElement.classList.remove('is-playable'); // Remove playable style by default

        // Only add listener and style if it's a playable hand card
        if (isHandCard) {
            const playerState = this.gameplayController.gameEngine.getPlayerState();
            const gameState = this.gameplayController.gameEngine.getGameState();
            // Check playability based on current game state
            const isCurrentlyPlayable = gameCard.canBePlayed(playerState.patience)
                               && playerState.board.length < CONFIG.GAME.MAX_BOARD_CARDS
                               && gameState.isPlayerTurn
                               && !gameState.gameOver;

            cardElement.classList.toggle('is-playable', isCurrentlyPlayable);

            if (isCurrentlyPlayable) {
                // Create a new bound handler for this specific card instance ID
                const boundHandler = this.gameplayController.handlePlayCardClick.bind(this.gameplayController, gameCard.instanceId);
                cardElement.addEventListener('click', boundHandler);
                cardElement.__boundPlayCardHandler__ = boundHandler; // Store reference for potential future removal
            }
        }
    }
}