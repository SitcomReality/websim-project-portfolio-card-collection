export class UIManager {
    constructor() {
        // Get references to DOM elements
        this.playerBoardElement = document.getElementById('player-board');
        this.opponentBoardElement = document.getElementById('opponent-side');
        this.playerHandElement = document.getElementById('player-hand');
        this.sanityElement = document.getElementById('sanity-value');
        this.patienceElement = document.getElementById('patience-value');
        this.patienceMaxElement = document.getElementById('patience-max');
        this.scoreElement = document.getElementById('score-value');
        this.drawButton = document.getElementById('draw-card');
        this.endTurnButton = document.getElementById('end-turn');
        this.restartButton = document.getElementById('restart-game');

        // Validate essential elements - including score now
        if (!this.playerBoardElement || !this.opponentBoardElement || !this.playerHandElement ||
            !this.sanityElement || !this.patienceElement || !this.patienceMaxElement || !this.scoreElement ||
            !this.drawButton || !this.endTurnButton || !this.restartButton) {
            console.error("UIManager Initialization Error: One or more critical DOM elements are missing.");
            // Create toast container even on error, so we can show the error toast
            this.toastContainer = this.createToastContainer();
            this.showToast("UI Error: Missing critical elements!", "error");
            return;
        }

        // Gameplay updater function (set externally by Gameplay.js)
        this.gameplayUpdater = null;
        this.updateGameControls = null;

        this.cardElements = new Map();
        this.toastContainer = this.createToastContainer();
    }

    // --- UTILITY ---
    delay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    getCardElement(card) {
        if (!card || !card.id) return null;
        return this.cardElements.get(card.id);
    }

    registerCardElement(cardId, element) {
        if (!element) {
            console.error(`Attempted to register null element for card ID: ${cardId}`);
            return;
        }
        element.dataset.cardId = cardId; 
        this.cardElements.set(cardId, element);
    }

    unregisterCardElement(cardId) {
        const element = this.cardElements.get(cardId);
        if (element && element.parentNode) {
            element.parentNode.removeChild(element);
        } else if (element) {
        } else {
        }
        this.cardElements.delete(cardId);
    }

    // --- UI UPDATE METHODS ---
    updatePlayerResources(sanity, patience, maxPatience, score) {
        if (this.sanityElement) {
            // Add visual cue for sanity change (e.g., flash red if decreased)
            const oldSanity = parseInt(this.sanityElement.textContent);
            if (!isNaN(oldSanity) && sanity < oldSanity) {
                this.sanityElement.classList.add('value-decreased');
                setTimeout(() => this.sanityElement.classList.remove('value-decreased'), 600);
            } else if (!isNaN(oldSanity) && sanity > oldSanity) {
                 this.sanityElement.classList.add('value-increased');
                 setTimeout(() => this.sanityElement.classList.remove('value-increased'), 600);
            }
            this.sanityElement.textContent = sanity;
        }
        if (this.patienceElement) this.patienceElement.textContent = patience;
        if (this.patienceMaxElement) this.patienceMaxElement.textContent = maxPatience;
        if (this.scoreElement) this.scoreElement.textContent = score;
    }

    // --- ANIMATION METHODS ---
    async animateAttack(attacker, defender) {
        const attackerEl = this.getCardElement(attacker);
        const defenderEl = this.getCardElement(defender);
        if (!attackerEl || !defenderEl) {
            console.warn("Animation failed: Attacker or defender element not found.");
            return;
        }

        console.log(`ANIMATION: ${attacker.project.title} attacks ${defender.project.title}`);

        // Store original position/transform for smooth return
        const originalAttackerTransform = attackerEl.style.transform;
        const originalDefenderTransform = defenderEl.style.transform;

        // Attacker moves forward slightly
        attackerEl.classList.add('attacking');
        attackerEl.style.transform = 'translateY(-15px) scale(1.05)'; 

        await this.delay(250); 

        // Defender gets hit (shake or flash)
        defenderEl.classList.add('hit');

        await this.delay(350); 

        // Return to original state
        attackerEl.classList.remove('attacking');
        defenderEl.classList.remove('hit');
        attackerEl.style.transform = originalAttackerTransform;
        defenderEl.style.transform = originalDefenderTransform;

    }

    async animateCardDestroyed(card) {
        const cardEl = this.getCardElement(card);
        if (!cardEl) {
             console.warn("Destroy animation failed: Card element not found.");
             return;
        }

        console.log(`ANIMATION: ${card.project.title} destroyed`);
        cardEl.classList.add('destroyed');
        // Wait for animation to complete (CSS transition/animation duration)
        await this.delay(600); 

        // Removal from DOM is now handled by unregisterCardElement called by CombatResolver's cleanupBoard
    }

    async animateDirectAttack(attackingCards, isOpponentAttacking) {
        console.log(`ANIMATION: Direct attack by ${isOpponentAttacking ? 'Opponent' : 'Player'}`);
        const targetElement = isOpponentAttacking
            ? this.sanityElement?.closest('.stat') 
            : this.scoreElement?.closest('.stat'); 

        if (!targetElement) {
             console.warn("Direct attack animation failed: Target stat element not found.");
        }

        const animatedElements = [];
        for (const card of attackingCards) {
            const cardEl = this.getCardElement(card);
            if (cardEl) {
                cardEl.classList.add('direct-attacking');
                animatedElements.push(cardEl);
            }
        }

        if (targetElement) targetElement.classList.add('direct-hit');

        await this.delay(600); 

        if (targetElement) targetElement.classList.remove('direct-hit');
        animatedElements.forEach(el => el.classList.remove('direct-attacking'));
    }

    async animateOpponentPlayCard(card) {
        console.log(`ANIMATION: Opponent plays ${card.project.title}`);
         // Find the element (it should have been registered by Gameplay.renderBoard)
         const cardEl = this.getCardElement(card);
         if (cardEl) {
             cardEl.classList.add('opponent-played');
             await this.delay(100); 
             cardEl.classList.remove('opponent-played');
             await this.delay(200); 
         } else {
             console.warn(`Could not find element for opponent played card: ${card?.project?.title}`);
             await this.delay(300); 
         }
    }

    animateCardCannotPlay(cardId) {
        const cardEl = this.cardElements.get(cardId);
        if (!cardEl) return;

        console.log(`ANIMATION: Cannot play card ${cardId}`);
        cardEl.classList.add('cannot-play');
        // Remove class after animation finishes
        setTimeout(() => {
            cardEl?.classList.remove('cannot-play'); 
        }, 500); 
    }

    // --- Notifications ---
    createToastContainer() {
        let container = document.getElementById('toast-container');
        if (!container) {
            container = document.createElement('div');
            container.id = 'toast-container';
            // Apply styles directly for robustness if CSS fails to load
            container.style.position = 'fixed';
            container.style.bottom = '80px'; // Position above nav buttons
            container.style.left = '50%';
            container.style.transform = 'translateX(-50%)';
            container.style.zIndex = '1001';
            container.style.display = 'flex';
            container.style.flexDirection = 'column';
            container.style.alignItems = 'center';
            container.style.gap = '10px';
            container.style.pointerEvents = 'none'; // Allow clicks through the container
            document.body.appendChild(container);
        }
        return container;
    }

    showToast(message, type = 'info') {
        // Prevent null container access if initialization failed early
        if (!this.toastContainer) {
            console.warn("Toast container not available, cannot show toast:", message);
            return;
        }
        console.log(`TOAST (${type}): ${message}`);
        const toast = document.createElement('div');
        toast.className = `toast toast-${type}`; // Use classes defined in CSS
        toast.textContent = message;
        toast.style.opacity = '0'; // Start transparent
        toast.style.transform = 'translateY(20px)'; // Start slightly lower
        toast.style.transition = 'opacity 0.4s ease-out, transform 0.4s ease-out'; // CSS transitions

        this.toastContainer.appendChild(toast);

        // Trigger fade in animation
        requestAnimationFrame(() => { // Use rAF for smoother start
            toast.style.opacity = '1';
            toast.style.transform = 'translateY(0)';
        });


        // Auto remove after a delay
        setTimeout(() => {
             toast.style.opacity = '0';
             toast.style.transform = 'translateY(20px)';
             setTimeout(() => {
                 // Check if the toast is still a child before removing
                 if (toast.parentNode === this.toastContainer) {
                     this.toastContainer.removeChild(toast);
                 }
             }, 500); // Wait for fade out transition
        }, 3000); // Duration toast is visible
    }

    // --- Game State Visuals ---
    showCombatStart() {
        console.log("UI: Combat Begins!");
        this.showToast("Combat Phase!", "info");
        // Maybe add a visual indicator like flashing the battlefield border
        const battlefield = document.querySelector('.battlefield');
        battlefield?.classList.add('combat-active');
    }

    showCombatEnd() {
        console.log("UI: Combat Ends!");
         // Remove visual indicator
         const battlefield = document.querySelector('.battlefield');
         battlefield?.classList.remove('combat-active');
    }

    showGameOver(winner, score, turns) {
        const message = `Game Over! ${winner === 'player' ? `You Win!` : `Opponent Wins!`} Score: ${score}, Turns: ${turns}`;
        this.showToast(message, winner === 'player' ? 'info' : 'error');

        // Optionally display a more prominent overlay
        let overlay = document.getElementById('game-over-overlay');
        if (!overlay) {
            overlay = document.createElement('div');
            overlay.id = 'game-over-overlay';
            overlay.innerHTML = `
                <div class="game-over-content">
                    <h2>Game Over</h2>
                    <p id="game-over-message"></p>
                    <button id="game-over-restart">Play Again</button>
                </div>
            `;
            document.body.appendChild(overlay);
            overlay.querySelector('#game-over-restart').addEventListener('click', () => {
                 overlay.style.display = 'none';
                 this.restartButton?.click(); 
            });
        }
        overlay.querySelector('#game-over-message').textContent = message;
        overlay.style.display = 'flex';
    }

    updateCardStats(card) {
        const cardEl = this.getCardElement(card);
        if (!cardEl) {
             return; 
        }

        const powerEl = cardEl.querySelector('.card-power');
        const healthEl = cardEl.querySelector('.card-health');

        if (powerEl) {
            powerEl.textContent = card.power;
            powerEl.classList.add('stat-changed');
            setTimeout(() => powerEl.classList.remove('stat-changed'), 500);
        }
        
        if (healthEl) {
            healthEl.textContent = card.health;
            healthEl.classList.add('stat-changed');
            setTimeout(() => healthEl.classList.remove('stat-changed'), 500);
        }
        
        cardEl.classList.toggle('has-shield', card.hasShield);
        cardEl.classList.toggle('is-stealthed', card.isStealthed);
    }
}