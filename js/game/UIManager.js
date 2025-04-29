export class UIManager {
    constructor() {
        // Get references to DOM elements
        this.playerBoardElement = document.getElementById('player-board');
        this.opponentBoardElement = document.getElementById('opponent-side');
        this.playerHandElement = document.getElementById('player-hand');
        this.sanityElement = document.getElementById('sanity-value');
        this.patienceElement = document.getElementById('patience-value');
        this.patienceMaxElement = document.getElementById('patience-max');
        this.scoreElement = document.getElementById('score-value') || { textContent: '' }; // Handle missing score element
        this.drawButton = document.getElementById('draw-card');
        this.endTurnButton = document.getElementById('end-turn');
        this.restartButton = document.getElementById('restart-game');

        // Gameplay updater function (set externally by Gameplay.js)
        this.gameplayUpdater = null; // Function to trigger a full UI refresh if needed
        this.updateGameControls = null; // Function to update button states

        this.cardElements = new Map(); // Map card ID to its DOM element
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
        element.dataset.cardId = cardId; // Ensure element has the ID
        this.cardElements.set(cardId, element);
        console.log(`Registered element for card ${cardId}`);
    }

    unregisterCardElement(cardId) {
        const element = this.cardElements.get(cardId);
        if (element && element.parentNode) {
            console.log(`Unregistering and removing element for card ${cardId}`);
            element.parentNode.removeChild(element);
        } else if (element) {
             console.log(`Unregistering element for card ${cardId} (no parent node found)`);
        } else {
             console.log(`Attempted to unregister non-existent element for card ${cardId}`);
        }
        this.cardElements.delete(cardId);
    }

    // --- UI UPDATE METHODS ---
    updatePlayerResources(sanity, patience, maxPatience, score) {
        this.sanityElement.textContent = sanity;
        this.patienceElement.textContent = patience;
        this.patienceMaxElement.textContent = maxPatience;
        this.scoreElement.textContent = score;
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
        attackerEl.style.transform = 'translateY(-15px) scale(1.05)'; // Example movement

        await this.delay(250); // Pause while attacker moves

        // Defender gets hit (shake or flash)
        defenderEl.classList.add('hit');

        await this.delay(350); // Hold the hit effect

        // Return to original state
        attackerEl.classList.remove('attacking');
        defenderEl.classList.remove('hit');
        attackerEl.style.transform = originalAttackerTransform;
        defenderEl.style.transform = originalDefenderTransform;

        // Update stats visually *after* animation resolves (or during hit?)
        // The combat loop calls updateCardStats after damage is dealt.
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
        await this.delay(600); // Match CSS animation duration

        // Removal from DOM is now handled by unregisterCardElement called by CombatResolver's cleanupBoard
        // This ensures the element exists during the animation.
    }

    async animateDirectAttack(attackingCards, isOpponentAttacking) {
        console.log(`ANIMATION: Direct attack by ${isOpponentAttacking ? 'Opponent' : 'Player'}`);
        const targetElement = isOpponentAttacking
            ? this.sanityElement.closest('.stat')
            : this.scoreElement.closest('.stat');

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

        await this.delay(600); // Hold animation state

        if (targetElement) targetElement.classList.remove('direct-hit');
        animatedElements.forEach(el => el.classList.remove('direct-attacking'));
    }

    async animateOpponentPlayCard(card) {
        console.log(`ANIMATION: Opponent plays ${card.project.title}`);
         // Find the element (it should have been registered by Gameplay.renderBoard)
         const cardEl = this.getCardElement(card);
         if (cardEl) {
             cardEl.classList.add('opponent-played');
             await this.delay(100); // Brief highlight
             cardEl.classList.remove('opponent-played');
         } else {
             console.warn(`Could not find element for opponent played card: ${card?.project?.title}`);
             await this.delay(300); // Still pause to simulate play
         }
    }

    animateCardCannotPlay(cardId) {
        const cardEl = this.cardElements.get(cardId);
        if (!cardEl) return;

        console.log(`ANIMATION: Cannot play card ${cardId}`);
        cardEl.classList.add('cannot-play');
        // Remove class after animation finishes
        setTimeout(() => {
            cardEl?.classList.remove('cannot-play'); // Add null check
        }, 500); // Match CSS animation duration
    }

    // --- Notifications ---
    createToastContainer() {
        let container = document.getElementById('toast-container');
        if (!container) {
            container = document.createElement('div');
            container.id = 'toast-container';
            container.style.position = 'fixed';
            container.style.bottom = '80px'; // Adjust as needed
            container.style.left = '50%';
            container.style.transform = 'translateX(-50%)';
            container.style.zIndex = '1001';
            container.style.display = 'flex';
            container.style.flexDirection = 'column';
            container.style.alignItems = 'center';
            container.style.gap = '10px';
            document.body.appendChild(container);
        }
        return container;
    }

    showToast(message, type = 'info') { // type can be 'info', 'warning', 'error'
        console.log(`TOAST (${type}): ${message}`);
        const toast = document.createElement('div');
        toast.className = `toast toast-${type}`;
        toast.textContent = message;

        this.toastContainer.appendChild(toast);

        // Trigger fade in animation
        requestAnimationFrame(() => {
            toast.style.opacity = '1';
            toast.style.transform = 'translateY(0)';
        });


        // Auto remove after a delay
        setTimeout(() => {
             toast.style.opacity = '0';
             toast.style.transform = 'translateY(20px)';
             setTimeout(() => {
                 if (toast.parentNode === this.toastContainer) { // Check if still attached
                     this.toastContainer.removeChild(toast);
                 }
             }, 500); // Match fade out duration
        }, 3000); // Toast visible duration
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
                 this.restartButton?.click(); // Trigger restart via existing button
            });
        }
        overlay.querySelector('#game-over-message').textContent = message;
        overlay.style.display = 'flex';
    }

    updateCardStats(card) {
        const cardEl = this.getCardElement(card);
        if (!cardEl) {
             // console.warn(`updateCardStats failed: Element not found for card ${card?.id}`);
             return; // Don't spam console if card was just destroyed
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
        
        // Update effects indicators
        cardEl.classList.toggle('has-shield', card.hasShield);
        cardEl.classList.toggle('is-stealthed', card.isStealthed);
    }
}