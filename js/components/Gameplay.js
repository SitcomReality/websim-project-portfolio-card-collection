import { CONFIG } from '../config/constants.js';
import { Card } from './Card.js'; // Visual Card component
import { GameEngine } from '../game/engine.js'; // Import the refactored engine
import { UIManager } from '../game/UIManager.js'; // Import UIManager

export class Gameplay {
    constructor(projects) {
        this.gameProjects = projects.filter(project => project.category); // Need category for stats

        // Initialize UI Manager FIRST
        this.uiManager = new UIManager();

        // Initialize the Game Engine and pass the UIManager
        this.gameEngine = new GameEngine(this.gameProjects, this.uiManager);

        // Add reference from UIManager back to this Gameplay instance for global updates if needed
        // Be careful with circular dependencies, might prefer an event bus later
        this.uiManager.gameplayUpdater = this.updateUI.bind(this);
        this.uiManager.updateGameControls = this.updateGameControls.bind(this); // Allow UIManager to trigger control updates

        // DOM Element References
        this.playerBoardElement = document.getElementById('player-board');
        this.playerHandElement = document.getElementById('player-hand');
        this.opponentBoardElement = document.getElementById('opponent-side');
        // Ensure these elements exist in the HTML before proceeding
        if (!this.playerBoardElement || !this.playerHandElement || !this.opponentBoardElement) {
             console.error("Critical gameplay elements (boards, hand) not found in DOM!");
             // Handle error appropriately, maybe throw or prevent initialization
             return;
        }

        this.sanityValueElement = document.getElementById('sanity-value');
        this.patienceValueElement = document.getElementById('patience-value');
        this.patienceMaxElement = document.getElementById('patience-max');
        const scoreElement = document.getElementById('score-value');
        if (!scoreElement) {
            console.warn("Element with ID 'score-value' not found. Score will not be displayed.");
            this.scoreValueElement = { textContent: '' }; // Dummy object
        } else {
            this.scoreValueElement = scoreElement;
        }
        this.drawButton = document.getElementById('draw-card');
        this.endTurnButton = document.getElementById('end-turn');
        this.restartButton = document.getElementById('restart-game');

        this.initialize();
    }

    initialize() {
        console.log("Gameplay: Initializing...");
        this.gameEngine.startGame();
        this.updateUI(); // Initial full UI sync
        console.log("Gameplay Initialized and UI Updated.");
    }

    restartGame() {
        console.log("Gameplay: Restarting game...");
        this.gameEngine.startGame();
        this.updateUI();
        this.uiManager.showToast("New Game Started!");
    }

    // Central UI Update Function
    updateUI() {
        // Add checks for critical elements
        if (!this.playerBoardElement || !this.playerHandElement || !this.opponentBoardElement) {
             console.error("Cannot update UI: Missing critical gameplay elements.");
             return;
        }

        const gameState = this.gameEngine.getGameState();
        const playerState = this.gameEngine.getPlayerState();
        const opponentState = this.gameEngine.getOpponentState();

        console.log("Updating UI...", { gameState, playerState, opponentState });

        // Update player resources via UIManager
        this.uiManager.updatePlayerResources(
            playerState.sanity,
            playerState.patience,
            playerState.maxPatience,
            playerState.score
        );

        // Update Player Board
        this.renderBoard(this.playerBoardElement, playerState.board, false);

        // Update Player Hand
        this.renderHand(this.playerHandElement, playerState.hand);

        // Update Opponent Board
        // Ensure opponentState.board exists before passing it
        this.renderBoard(this.opponentBoardElement, opponentState.board || [], true); // Use empty array if undefined

        // Update Game State UI (Turn indicator, buttons)
        this.updateGameControls(gameState); // Use internal method

        if (gameState.gameOver) {
            console.log("Game is over, final UI state.");
            // UIManager might handle displaying the game over message/overlay based on gameState
            this.uiManager.showGameOver?.(gameState.winner, playerState.score, gameState.turn);
        }

        console.log("UI Update Complete.");
    }

    // Helper function to render a board (player or opponent)
    renderBoard(boardElement, boardCards, isOpponent) {
        if (!boardElement) {
             console.error("RenderBoard failed: boardElement is null or undefined.");
             return;
        }
         if (!Array.isArray(boardCards)) {
             console.error("RenderBoard failed: boardCards is not an array.", boardCards);
             boardCards = []; // Attempt to recover by using an empty array
         }

        // Preserve existing elements with matching IDs to potentially keep animations smooth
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
             // Check if UIManager is tracking this before unregistering
             if (this.uiManager.cardElements.has(el.dataset.cardId)) {
                 this.uiManager.unregisterCardElement(el.dataset.cardId); // Let UIManager handle DOM removal
             } else if (el.parentNode) {
                 // Fallback if UIManager somehow lost track
                 el.parentNode.removeChild(el);
             }
        });

        // Add or update cards
        boardCards.forEach(gameCard => {
            let cardElement = boardElement.querySelector(`[data-card-id="${gameCard.id}"]`);

            if (!cardElement) {
                // Card not found on this specific board element, create/move it
                const existingElement = this.uiManager.cardElements.get(gameCard.id);

                if (existingElement && existingElement.parentElement !== boardElement) {
                     // Card exists elsewhere (e.g., hand), move it
                     console.log(`Moving card ${gameCard.id} to ${isOpponent ? 'opponent' : 'player'} board.`);
                     existingElement.parentElement.removeChild(existingElement); // Remove from old parent
                     cardElement = existingElement; // Reuse the element
                     cardElement.className = 'card gameplay-card board-card card-small game-card-active'; // Reset classes
                     boardElement.appendChild(cardElement); // Add to the new board
                } else if (!existingElement) {
                     // Card is completely new to the UI
                     console.log(`Rendering new card ${gameCard.id} to ${isOpponent ? 'opponent' : 'player'} board.`);
                     const cardComponent = new Card(gameCard.project, true); // True for gameplay card
                     cardElement = cardComponent.createCardElement();
                     cardElement.classList.add('gameplay-card', 'board-card', 'card-small', 'game-card-active');
                     this.uiManager.registerCardElement(gameCard.id, cardElement); // Register new element
                     boardElement.appendChild(cardElement); // Add to the board
                } else {
                    // Element exists and is already on this board (should be rare with above logic, but safe)
                    cardElement = existingElement;
                }
            }

            // Update the card's visual state regardless of whether it was new or existing
            this.updateCardElement(cardElement, gameCard);
            // Add event listeners if needed for board cards (e.g., targeting)
             // cardElement.removeEventListener('click', this.handlePlayCardClick); // Remove hand listener
             // Add board card listeners here if required
        });
    }

    // Helper function to render a hand
    renderHand(handElement, handCards) {
         if (!handElement) {
             console.error("RenderHand failed: handElement is null or undefined.");
             return;
         }
          if (!Array.isArray(handCards)) {
             console.error("RenderHand failed: handCards is not an array.", handCards);
             handCards = []; // Attempt to recover by using an empty array
         }


        // More efficient hand update: Track existing, add new, remove old
        const currentCardIdsInHand = new Set(handCards.map(c => c.id));
        const elementsToRemove = [];
        const existingElements = new Map(); // Track elements currently in the hand DOM

        // Identify elements to remove or keep
        handElement.querySelectorAll('.card[data-card-id]').forEach(el => {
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
                // Card is new to the hand (drawn or returned)
                console.log(`Rendering new card ${gameCard.id} to hand.`);
                const cardComponent = new Card(gameCard.project, true);
                cardElement = cardComponent.createCardElement();
                cardElement.classList.add('gameplay-card', 'hand-card', 'card-small', 'game-card-active');
                this.uiManager.registerCardElement(gameCard.id, cardElement);
                handElement.appendChild(cardElement);

                // Add play card interaction ONLY to hand cards
                // Use a unique handler reference or manage listeners carefully
                cardElement.removeEventListener('click', this.boundPlayCardHandler); // Remove previous if any
                // Create a bound version of the handler to ensure 'this' context
                this.boundPlayCardHandler = this.handlePlayCardClick.bind(this, gameCard.id, cardElement);
                cardElement.addEventListener('click', this.boundPlayCardHandler);

            }

             // Always update the element's state
             this.updateCardElement(cardElement, gameCard);
        });

        // Ensure cards overlap correctly if needed (adjust CSS or JS positioning)
    }

    updateCardElement(cardElement, gameCard) {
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
        cardElement.classList.toggle('can-attack', !!gameCard.canAttack && gameCard.power > 0); // Show only if can attack AND has power > 0

        // Indicate if card is playable based on current patience
        const playerState = this.gameEngine.getPlayerState(); // Get current patience
        const isPlayable = gameCard.canBePlayed(playerState.patience) && playerState.board.length < CONFIG.GAME.MAX_BOARD_CARDS;
        cardElement.classList.toggle('is-playable', isPlayable && this.gameEngine.isPlayerTurn() && !this.gameEngine.isGameOver());
    }

    handlePlayCardClick(cardId, cardElement) { // cardElement might not be needed here anymore
        if (!this.gameEngine.isPlayerTurn() || this.gameEngine.isGameOver()) return;

        console.log(`Attempting to play card: ${cardId}`);
        const played = this.gameEngine.playCard(cardId); // Engine handles logic

        if (played) {
            console.log(`Card ${cardId} played successfully.`);
            // UI update will be triggered after successful play confirmation maybe?
            // Or engine signals back via UIManager?
             this.updateUI(); // For now, trigger full update after successful play
        } else {
            console.log(`Card ${cardId} could not be played.`);
            // Feedback (e.g., shake animation) is triggered within Player.playCard via UIManager
        }
    }

    // --- Player Actions ---
    drawCard() {
        if (!this.gameEngine.isPlayerTurn() || this.gameEngine.isGameOver()) return;
        const drew = this.gameEngine.playerDrawCard();
        if (drew) {
            this.updateUI(); // Update hand display
        } else {
            this.uiManager.showToast("Cannot draw card (Hand full or deck empty).");
        }
    }

    endTurn() {
        if (!this.gameEngine.isPlayerTurn() || this.gameEngine.isGameOver()) return;
        this.updateGameControls(this.gameEngine.getGameState()); // Disable controls immediately
        // Engine.endTurn() handles the async flow and subsequent UI updates via TurnManager/UIManager
        this.gameEngine.endTurn();
    }

    // --- Control Updates ---
    updateGameControls(gameState) {
         if (!this.drawButton || !this.endTurnButton || !this.restartButton) return; // Safety check

        const isPlayerTurn = gameState.isPlayerTurn;
        const isGameOver = gameState.gameOver;

        // Enable/disable buttons based on game state
        this.drawButton.disabled = !isPlayerTurn || isGameOver;
        this.endTurnButton.disabled = !isPlayerTurn || isGameOver;
        this.restartButton.disabled = false; // Always allow restart

        // Add/remove 'disabled' class for visual styling of interaction areas
        this.playerHandElement?.classList.toggle('disabled', !isPlayerTurn || isGameOver);
        this.playerBoardElement?.classList.toggle('disabled', true); // Player board cards usually not interactive directly
        this.opponentBoardElement?.classList.toggle('disabled', true); // Opponent board cards usually not interactive directly
    }
}