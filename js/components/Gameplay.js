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

        // DOM Element References - remain the same
        this.playerBoardElement = document.getElementById('player-board');
        this.playerHandElement = document.getElementById('player-hand');
        this.opponentBoardElement = document.getElementById('opponent-side');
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
        // Add references for gameplay controls if needed later
        this.drawButton = document.getElementById('draw-card');
        this.endTurnButton = document.getElementById('end-turn');
        this.restartButton = document.getElementById('restart-game');

        this.initialize();
    }

    initialize() {
        console.log("Gameplay: Initializing...");
        this.gameEngine.startGame();
        this.bindCardEvents(); // Bind events after initial render setup
        this.updateUI(); // Initial full UI sync
        console.log("Gameplay Initialized and UI Updated.");
    }

    restartGame() {
        console.log("Gameplay: Restarting game...");
        this.gameEngine.startGame();
        this.bindCardEvents(); // Re-bind events after restart potentially clears elements
        this.updateUI();
        this.uiManager.showToast("New Game Started!");
    }

    // Central UI Update Function
    updateUI() {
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
        this.renderBoard(this.opponentBoardElement, opponentState.board, true);

        // Update Game State UI (Turn indicator, buttons)
        this.updateGameControls(gameState);

        if (gameState.gameOver) {
            console.log("Game is over, final UI state.");
            // UIManager handles displaying the game over message/overlay
        }

        console.log("UI Update Complete.");
    }

    // Helper function to render a board (player or opponent)
    renderBoard(boardElement, boardCards, isOpponent) {
        // Preserve existing elements with matching IDs to potentially keep animations smooth
        const existingCardIds = new Set();
        const cardsToRemove = [];

        // Identify existing cards and mark for potential removal
        boardElement.querySelectorAll('.card').forEach(el => {
            const cardId = el.dataset.cardId;
            if (cardId) {
                existingCardIds.add(cardId);
            } else {
                cardsToRemove.push(el); // Remove elements without ID just in case
            }
        });

        // Remove elements without a valid ID
        cardsToRemove.forEach(el => boardElement.removeChild(el));

        // Add or update cards
        boardCards.forEach(gameCard => {
            let cardElement = this.uiManager.getCardElement(gameCard); // Check if UIManager already tracks it
            if (!cardElement || cardElement.parentElement !== boardElement) {
                // Card element doesn't exist or is in the wrong place (e.g., moved from hand)
                cardElement = this.uiManager.cardElements.get(gameCard.id); // Get from map if exists
                if (cardElement && cardElement.parentElement) {
                    cardElement.parentElement.removeChild(cardElement); // Remove from old parent (e.g., hand)
                }

                const cardComponent = new Card(gameCard.project, true); // True for gameplay card
                cardElement = cardComponent.createCardElement();
                cardElement.classList.add('board-card', 'card-small');
                // Force back view for board cards - could use a specific class or data attribute
                cardElement.classList.add('game-card-active'); // Assuming this shows back

                this.uiManager.registerCardElement(gameCard.id, cardElement); // Register new element
                boardElement.appendChild(cardElement); // Add to the board
                console.log(`Rendered new card ${gameCard.id} to ${isOpponent ? 'opponent' : 'player'} board.`);
            } else {
                // Card already exists on this board, just update stats/state
                this.updateCardElement(cardElement, gameCard);
            }
            existingCardIds.delete(gameCard.id); // Mark this card as processed
        });

        // Remove cards that are no longer on the logical board
        existingCardIds.forEach(cardIdToRemove => {
            const elementToRemove = boardElement.querySelector(`[data-card-id="${cardIdToRemove}"]`);
            if (elementToRemove) {
                console.log(`Removing stale card ${cardIdToRemove} from ${isOpponent ? 'opponent' : 'player'} board UI.`);
                this.uiManager.unregisterCardElement(cardIdToRemove); // Let UIManager handle removal/cleanup
                // Note: unregisterCardElement should handle the DOM removal
            }
        });
    }

    // Helper function to render a hand
    renderHand(handElement, handCards) {
        handElement.innerHTML = ''; // Clear previous state is simpler for hand
        this.uiManager.cardElements = new Map([...this.uiManager.cardElements.entries()]
            .filter(([id, el]) => el.closest('#player-board, #opponent-side'))); // Clear hand cards from map

        handCards.forEach(gameCard => {
            const cardComponent = new Card(gameCard.project, true);
            const cardElement = cardComponent.createCardElement();

            cardElement.classList.add('hand-card', 'card-small');
            // Ensure hand cards show front initially, maybe flip on hover/click?
            // For now, keep flipped state default. Add interaction if needed.
            cardElement.classList.add('game-card-active'); // Show back with stats by default

            this.updateCardElement(cardElement, gameCard); // Set stats/state

            // Add play card interaction
            cardElement.addEventListener('click', () => {
                this.handlePlayCardClick(gameCard.id, cardElement);
            });

            this.uiManager.registerCardElement(gameCard.id, cardElement); // Register card
            handElement.appendChild(cardElement);
        });
    }

    // Helper to update existing card element's visuals
    updateCardElement(cardElement, gameCard) {
        cardElement.dataset.cardId = gameCard.id; // Ensure ID is set

        const powerEl = cardElement.querySelector('.card-power');
        const healthEl = cardElement.querySelector('.card-health');
        const costEl = cardElement.querySelector('.card-cost');

        if (powerEl) powerEl.textContent = gameCard.power;
        if (healthEl) healthEl.textContent = gameCard.health;
        if (costEl) costEl.textContent = gameCard.cost;

        // Update status indicators
        cardElement.classList.toggle('has-shield', gameCard.hasShield);
        cardElement.classList.toggle('is-stealthed', gameCard.isStealthed);
        // Add can-attack indicator?
        cardElement.classList.toggle('can-attack', gameCard.canAttack); // Example class
    }

    handlePlayCardClick(cardId, cardElement) {
        if (!this.gameEngine.isPlayerTurn() || this.gameEngine.isGameOver()) return;

        console.log(`Attempting to play card: ${cardId}`);
        const played = this.gameEngine.playCard(cardId); // playCard now returns boolean

        if (played) {
            console.log(`Card ${cardId} played successfully.`);
            // Card moved from hand to board logically. UI update will handle visual move.
            this.updateUI();
        } else {
            console.log(`Card ${cardId} could not be played.`);
            // Visual feedback handled by UIManager called within Player.playCard
            // this.uiManager.animateCardCannotPlay(cardId); // Ensure this is called from Player logic
        }
    }

    // Player Actions (delegated to engine)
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
        this.gameEngine.endTurn();
        // Engine handles turn progression, AI, combat.
        // The endTurn process is now async because of AI and combat delays.
        // We need to update the UI *after* the opponent's turn and combat are fully resolved.
        // This is handled by the TurnManager calling updateUI via the uiManager reference.
        // For now, we disable controls immediately.
        this.updateGameControls(this.gameEngine.getGameState());
    }

    updateGameControls(gameState) {
        const isPlayerTurn = gameState.isPlayerTurn;
        const isGameOver = gameState.gameOver;

        // Enable/disable buttons based on game state
        this.drawButton.disabled = !isPlayerTurn || isGameOver;
        this.endTurnButton.disabled = !isPlayerTurn || isGameOver;
        this.restartButton.disabled = false; // Always allow restart? Or only when game over?

        // Disable card interactions if not player's turn or game over
        this.playerHandElement.classList.toggle('disabled', !isPlayerTurn || isGameOver);
        this.playerBoardElement.classList.toggle('disabled', !isPlayerTurn || isGameOver); // Can't target own cards? Maybe enable later for abilities.
        this.opponentBoardElement.classList.toggle('disabled', !isPlayerTurn || isGameOver); // Can't target opponent cards? Maybe enable later for abilities.

        // Highlight whose turn it is (optional)
        // Example: document.body.classList.toggle('player-turn', isPlayerTurn && !isGameOver);
        // Example: document.body.classList.toggle('opponent-turn', !isPlayerTurn && !isGameOver);
    }

    bindCardEvents() {
        // Event delegation for card clicks might be more efficient if boards get very large
        // For now, direct binding in renderHand is okay.
        // This function could be used to set up delegated listeners on the containers if needed.
        console.log("Card events bound (or re-bound).");
    }
}