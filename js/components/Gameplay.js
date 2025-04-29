import { CONFIG } from '../config/constants.js';
import { Card } from './Card.js'; // Visual Card component
import { GameEngine } from '../game/engine.js'; // Import the refactored engine

export class Gameplay {
    constructor(projects) {
        this.gameProjects = projects.filter(project => project.category); // Need category for stats

        // Initialize the Game Engine
        // TODO: Pass a proper UIManager instance if available/needed
        this.gameEngine = new GameEngine(this.gameProjects, null);

        // DOM Element References
        this.playerBoardElement = document.getElementById('player-board');
        this.playerHandElement = document.getElementById('player-hand');
        this.opponentBoardElement = document.getElementById('opponent-side'); // Added Opponent board element ref
        this.sanityValueElement = document.getElementById('sanity-value');
        this.patienceValueElement = document.getElementById('patience-value');
        this.patienceMaxElement = document.getElementById('patience-max');
        // Find score element if it exists in HTML, otherwise handle null
        const scoreElement = document.getElementById('score-value');
        if (!scoreElement) {
            console.warn("Element with ID 'score-value' not found. Score will not be displayed.");
            this.scoreValueElement = { textContent: '' }; // Dummy object to prevent errors
        } else {
            this.scoreValueElement = scoreElement;
        }

        this.initialize();
    }

    initialize() {
        this.gameEngine.startGame();
        this.updateUI();
        console.log("Gameplay Initialized and UI Updated.");
    }

    // Central UI Update Function
    updateUI() {
        const gameState = this.gameEngine.getGameState();
        const playerState = this.gameEngine.getPlayerState();
        const opponentState = this.gameEngine.getOpponentState();

        console.log("Updating UI...", { gameState, playerState, opponentState });

        if (gameState.gameOver) {
            console.log("Game is over, final UI state.");
            // Optionally add a visual overlay or disable controls
            // Display final message (already handled by alert in TurnManager for now)
        }

        // Update resources
        this.sanityValueElement.textContent = playerState.sanity;
        this.patienceValueElement.textContent = playerState.patience;
        this.patienceMaxElement.textContent = playerState.maxPatience;
        this.scoreValueElement.textContent = playerState.score;

        // Update Player Board
        this.renderBoard(this.playerBoardElement, playerState.board, false);

        // Update Player Hand
        this.renderHand(this.playerHandElement, playerState.hand);

        // Update Opponent Board
        this.renderBoard(this.opponentBoardElement, opponentState.board, true);

        // TODO: Update Opponent Hand (e.g., show card backs based on opponentState.handCount)
        // TODO: Update turn indicator / highlight active player

        console.log("UI Update Complete.");
    }

    // Helper function to render a board (player or opponent)
    renderBoard(boardElement, boardCards, isOpponent) {
        boardElement.innerHTML = ''; // Clear previous state
        boardCards.forEach(gameCard => {
            const cardComponent = new Card(gameCard.project, true);
            const cardElement = cardComponent.createCardElement();

            // Ensure game cards show their back and have game-specific classes
            cardElement.classList.add('board-card', 'card-small', 'game-card-active'); // 'game-card-active' forces back view
            // Set data-id for potential targeting by UIManager
            cardElement.dataset.cardId = gameCard.id;

            // Update displayed stats on the card back
            const powerEl = cardElement.querySelector('.card-power');
            const healthEl = cardElement.querySelector('.card-health');
            const costEl = cardElement.querySelector('.card-cost'); // Cost display might be different now

            if (powerEl) powerEl.textContent = gameCard.power;
            if (healthEl) healthEl.textContent = gameCard.health;
            if (costEl) costEl.textContent = gameCard.cost; // Update cost display

            // Add indicators for shield/stealth if needed (using CSS classes)
            cardElement.classList.toggle('has-shield', gameCard.hasShield);
            cardElement.classList.toggle('is-stealthed', gameCard.isStealthed);

            boardElement.appendChild(cardElement);
        });
    }

    // Helper function to render a hand
    renderHand(handElement, handCards) {
        handElement.innerHTML = ''; // Clear previous state
        handCards.forEach(gameCard => {
            const cardComponent = new Card(gameCard.project, true);
            const cardElement = cardComponent.createCardElement();

            cardElement.classList.add('hand-card', 'card-small', 'game-card-active');
            cardElement.dataset.cardId = gameCard.id;

            // Update displayed stats (cost needed for playability check)
            const powerEl = cardElement.querySelector('.card-power');
            const healthEl = cardElement.querySelector('.card-health');
            const costEl = cardElement.querySelector('.card-cost');

            if (powerEl) powerEl.textContent = gameCard.power;
            if (healthEl) healthEl.textContent = gameCard.health;
            if (costEl) costEl.textContent = gameCard.cost;

            // Add play card interaction
            cardElement.addEventListener('click', () => {
                this.handlePlayCardClick(gameCard.id, cardElement);
            });

            handElement.appendChild(cardElement);
        });
    }

    handlePlayCardClick(cardId, cardElement) {
        if (!this.gameEngine.isPlayerTurn || this.gameEngine.isGameOver()) return;

        const played = this.gameEngine.playCard(cardId);
        if (played) {
            this.updateUI(); // Re-render board, hand, resources
        } else {
            // Visual feedback that card can't be played (shake)
            cardElement.classList.add('cannot-play');
            setTimeout(() => {
                cardElement.classList.remove('cannot-play');
            }, 500);
        }
    }

    drawCard() {
        if (this.gameEngine.isGameOver()) return;
        const drew = this.gameEngine.playerDrawCard();
        if (drew) {
            this.updateUI(); // Update hand display
        }
    }

    endTurn() {
        if (this.gameEngine.isGameOver()) return;
        this.gameEngine.endTurn();
        // The engine now handles turn progression and combat initiation
        // We might need async handling here if AI/
    }
}