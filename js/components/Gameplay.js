import { CONFIG } from '../config/constants.js';
import { Card } from './Card.js'; // Visual Card component
import { GameCard } from '../game/GameCard.js'; // Logical GameCard class
import { GameEngine } from '../game/engine.js';

export class Gameplay {
    constructor(projects) {
        this.gameProjects = projects.filter(project => project.category); // Need category for stats
        this.gameEngine = new GameEngine(this.gameProjects);

        // DOM Element References
        this.playerBoardElement = document.getElementById('player-board');
        this.playerHandElement = document.getElementById('player-hand');
        this.sanityValueElement = document.getElementById('sanity-value');
        this.patienceValueElement = document.getElementById('patience-value');
        this.patienceMaxElement = document.getElementById('patience-max');
        this.scoreValueElement = document.getElementById('score-value'); // Get score element

        this.initialize();
    }

    initialize() {
        this.gameEngine.startGame();
        this.updateUI();
        console.log("Gameplay Initialized and UI Updated.");
    }

    updateUI() {
        if (this.gameEngine.isGameOver()) {
            console.log("Game is over, skipping UI update.");
            // Optionally add a visual overlay or disable controls
            return;
        }

        // Update resources
        this.sanityValueElement.textContent = this.gameEngine.getSanity();
        this.patienceValueElement.textContent = this.gameEngine.getPatience();
        this.patienceMaxElement.textContent = this.gameEngine.getMaxPatience();
        this.scoreValueElement.textContent = this.gameEngine.getScore(); // Update score display

        // Clear and update the player board
        this.playerBoardElement.innerHTML = '';
        const boardCards = this.gameEngine.getBoardCards();
        boardCards.forEach(gameCard => {
            // Use the visual Card component, passing true for isGameplayCard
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

            // Add attack interaction (later, for combat phase)
            // cardElement.addEventListener('click', () => this.handleBoardCardClick(gameCard));

            this.playerBoardElement.appendChild(cardElement);
        });

        // Clear and update the player hand
        this.playerHandElement.innerHTML = '';
        const handCards = this.gameEngine.getHandCards();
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

            // Add hover effect / tooltip showing ability? Maybe later.

            this.playerHandElement.appendChild(cardElement);
        });

        // Update Opponent board (placeholder for now)
        // This would mirror player board update logic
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