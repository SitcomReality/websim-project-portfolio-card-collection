export class GameOverUIManager {
    constructor(restartButtonElement, toastManagerInstance) {
        this.restartButton = restartButtonElement;
        this.toastManager = toastManagerInstance;
        this.overlay = null; // Will be created on first game over
    }

    show(winner, score, turns) {
        const message = `Game Over! ${winner === 'player' ? `You Win!` : `Opponent Wins!`} Score: ${score}, Turns: ${turns}`;
        
        if (this.toastManager) {
            this.toastManager.show(message, winner === 'player' ? 'info' : 'error');
        } else {
            console.warn("GameOverUIManager: ToastManager not available for displaying game over message.");
        }

        if (!this.overlay) {
            this.overlay = document.createElement('div');
            this.overlay.id = 'game-over-overlay';
            this.overlay.innerHTML = `
                <div class="game-over-content">
                    <h2>Game Over</h2>
                    <p id="game-over-message"></p>
                    <button id="game-over-restart-btn">Play Again</button>
                </div>
            `;
            document.body.appendChild(this.overlay);
            
            const gameOverRestartButton = this.overlay.querySelector('#game-over-restart-btn');
            if (gameOverRestartButton) {
                gameOverRestartButton.addEventListener('click', () => {
                    if (this.overlay) {
                        this.overlay.style.display = 'none';
                    }
                    // Trigger the main restart button's click handler
                    // This keeps the restart logic centralized in GameplayController
                    this.restartButton?.click(); 
                });
            } else {
                console.error("GameOverUIManager: Could not find restart button in overlay template.");
            }
        }
        
        const messageElement = this.overlay.querySelector('#game-over-message');
        if (messageElement) {
            messageElement.textContent = message;
        } else {
            console.error("GameOverUIManager: Could not find message element in overlay template.");
        }
        
        this.overlay.style.display = 'flex';
    }

    hide() {
        if (this.overlay) {
            this.overlay.style.display = 'none';
        }
    }
}