import { CONFIG } from '../config/constants.js';
import { Card } from './Card.js';
import { GameCard } from '../game/GameCard.js';
import { GameEngine } from '../game/engine.js';

export class Gameplay {
    constructor(projects) {
        this.gameProjects = projects.filter(project => project.gameAttributes);
        this.gameEngine = new GameEngine(this.gameProjects);
        
        this.playerBoardElement = document.getElementById('player-board');
        this.playerHandElement = document.getElementById('player-hand');
        this.sanityValueElement = document.getElementById('sanity-value');
        this.patienceValueElement = document.getElementById('patience-value');
        this.patienceMaxElement = document.getElementById('patience-max');
        
        this.initialize();
    }
    
    initialize() {
        this.gameEngine.startGame();
        this.updateUI();
    }
    
    updateUI() {
        // Update resources
        this.sanityValueElement.textContent = this.gameEngine.getSanity();
        this.patienceValueElement.textContent = this.gameEngine.getPatience();
        this.patienceMaxElement.textContent = this.gameEngine.getMaxPatience();
        
        // Clear and update the board
        this.playerBoardElement.innerHTML = '';
        const boardCards = this.gameEngine.getBoardCards();
        boardCards.forEach(gameCard => {
            const cardElement = new Card(gameCard.project, true).createCardElement();
            // Add game specific styling and interactions
            cardElement.classList.add('board-card', 'card-small'); 
            // Add current stats
            cardElement.querySelector('.card-power').textContent = gameCard.power;
            cardElement.querySelector('.card-health').textContent = gameCard.health;
            
            this.playerBoardElement.appendChild(cardElement);
        });
        
        // Clear and update the hand
        this.playerHandElement.innerHTML = '';
        const handCards = this.gameEngine.getHandCards();
        handCards.forEach(gameCard => {
            const cardElement = new Card(gameCard.project, true).createCardElement();
            // Add game specific styling and interactions
            cardElement.classList.add('hand-card', 'card-small'); 
            
            // Add play card interaction
            cardElement.addEventListener('click', () => {
                if (this.gameEngine.canPlayCard(gameCard)) {
                    this.gameEngine.playCard(gameCard);
                    this.updateUI();
                } else {
                    // Visual feedback that card can't be played
                    cardElement.classList.add('cannot-play');
                    setTimeout(() => {
                        cardElement.classList.remove('cannot-play');
                    }, 500);
                }
            });
            
            this.playerHandElement.appendChild(cardElement);
        });
    }
    
    drawCard() {
        const drew = this.gameEngine.drawCard();
        if (drew) {
            this.updateUI();
        }
    }
    
    endTurn() {
        this.gameEngine.endTurn();
        this.updateUI();
    }
    
    restartGame() {
        this.gameEngine.startGame();
        this.updateUI();
    }
}