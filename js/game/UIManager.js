import { AttackAnimation } from './ui/AttackAnimation.js'; // Import the new AttackAnimation class
import { FloatingText } from './ui/FloatingText.js'; // Import FloatingText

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
        this.battlefieldElement = document.querySelector('.battlefield'); // Get battlefield for animation container
        this.floatingTextContainer = null; // Will be created if needed

        // Validate essential elements - including score now
        if (!this.playerBoardElement || !this.opponentBoardElement || !this.playerHandElement ||
            !this.sanityElement || !this.patienceElement || !this.patienceMaxElement || !this.scoreElement ||
            !this.drawButton || !this.endTurnButton || !this.restartButton || !this.battlefieldElement) {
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
        this.lastPatience = null; // Track last known patience value
        this.lastScore = null; // Track last known score value

        // Instantiate AttackAnimation
        this.attackAnimation = new AttackAnimation(this.battlefieldElement);

        // Create container for floating text relative to battlefield
        this.createFloatingTextContainer();
    }

    // --- UTILITY ---
    delay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    getCardElement(card) {
        if (!card || !card.instanceId) return null;
        return this.cardElements.get(card.instanceId);
    }

    registerCardElement(cardInstanceId, element) {
        if (!element) {
            console.error(`Attempted to register null element for card instance ID: ${cardInstanceId}`);
            return;
        }
        if (!cardInstanceId) {
             console.error("Attempted to register card element with null/undefined instanceId", element);
             return;
        }
        element.dataset.cardInstanceId = cardInstanceId;
        this.cardElements.set(cardInstanceId, element);
    }

    unregisterCardElement(cardInstanceId) {
        if (!cardInstanceId) {
            console.warn("unregisterCardElement called with invalid instanceId");
            return;
        }
        const element = this.cardElements.get(cardInstanceId);
        if (element) {
            // Remove from DOM if it has a parent
            if (element.parentNode) {
                element.parentNode.removeChild(element);
            } else {
                // Element exists in map but not in DOM - may have already been removed.
                // This is not necessarily an error if cleanup happened quickly.
                // console.log(`unregisterCardElement: Element for ${cardInstanceId} found in map but not in DOM.`);
            }
            // Always remove from the map
            this.cardElements.delete(cardInstanceId);
            // console.log(`Unregistered card element: ${cardInstanceId}`);
        } else {
             // Element not found in map - might have already been unregistered.
             // This is likely harmless if cleanup logic runs multiple times on the same card.
             // console.warn(`unregisterCardElement: Element for ${cardInstanceId} not found in map. Already unregistered?`);
        }
    }

    // --- UI UPDATE METHODS ---
    updatePlayerResources(sanity, patience, maxPatience, score) {
        // Sanity Update
        if (this.sanityElement) {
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

        // Patience Update
        if (this.patienceElement) {
            if (this.lastPatience !== null && patience > this.lastPatience) {
                 this.patienceElement.classList.add('value-increased');
                 setTimeout(() => this.patienceElement.classList.remove('value-increased'), 600);
            }
            this.patienceElement.textContent = patience;
        }
        if (this.patienceMaxElement) this.patienceMaxElement.textContent = maxPatience;
        this.lastPatience = patience; // Store current value for next comparison

        // Score Update
        if (this.scoreElement) {
            if (this.lastScore !== null && score > this.lastScore) {
                this.scoreElement.classList.add('value-increased');
                setTimeout(() => this.scoreElement.classList.remove('value-increased'), 600);
            }
            this.scoreElement.textContent = score;
            this.lastScore = score; // Store current value for next comparison
        }
    }

    // --- ANIMATION METHODS ---
    /**
     * Orchestrates the attack animation sequence including the main visual effect
     * and card state changes.
     * @param {GameCard} attacker - The attacking card object.
     * @param {GameCard} defender - The defending card object.
     * @param {number} damage - The damage amount (attacker's power).
     */
    async animateAttack(attacker, defender, damage) {
        const attackerEl = this.getCardElement(attacker);
        const defenderEl = this.getCardElement(defender);
        if (!attackerEl || !defenderEl) {
            console.warn(`Attack animation failed: Attacker (${attacker?.instanceId}) or defender (${defender?.instanceId}) element not found.`);
            return;
        }

        console.log(`ANIMATION: ${attacker.project.title} (${attacker.instanceId}) attacks ${defender.project.title} (${defender.instanceId}) for ${damage} damage.`);

        // 1. Mark Attacker State
        attackerEl.classList.add('attacking');
        attackerEl.style.zIndex = '10'; // Bring attacker temporarily to front

        // 2. Play the main attack effect animation
        // Use await here to ensure the projectile animation plays before the hit state
        await this.attackAnimation.play(attackerEl, defenderEl, damage);

        // 3. Mark Defender Hit State (after projectile animation completes)
        defenderEl.classList.add('hit');
        defenderEl.style.zIndex = '5'; // Keep defender below attacker during interaction

        // 4. Short pause for impact visual
        await this.delay(250); // Adjust delay as needed

        // 5. Reset Visual States
        attackerEl.classList.remove('attacking');
        defenderEl.classList.remove('hit');
        attackerEl.style.zIndex = ''; // Reset z-index
        defenderEl.style.zIndex = ''; // Reset z-index
    }

    async animateCardDestroyed(card) {
        const cardEl = this.getCardElement(card);
        if (!cardEl) {
             // Card element not found in map. It might have already been unregistered/animated by a concurrent process.
             // Log this situation but don't treat it as a critical error.
             console.warn(`Destroy animation skipped: Card element not found for ${card?.project?.title} (${card?.instanceId}). Might be already processed.`);
             return; // Exit gracefully
        }

        // Check if already animating destruction to prevent visual glitches or redundant waits
        if (cardEl.classList.contains('destroyed')) {
            console.log(`Destroy animation skipped: Card ${card?.instanceId} is already animating destruction.`);
            return;
        }

        console.log(`ANIMATION: ${card.project.title} (${card.instanceId}) destroyed`);
        cardEl.classList.add('destroyed');
        // Wait for animation to complete based on CSS transition/animation duration
        // Ensure this duration matches your CSS
        await this.delay(600);

        // It's safer for the caller (CombatResolver.cleanupBoard) to handle the removal
        // from the DOM via unregisterCardElement AFTER all animations and effects for a phase
        // are processed, reducing the chance of this element being removed prematurely.
        // However, the current structure calls unregister immediately after animate.
        // The safety check at the start of this function is the primary guard against errors.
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
            } else {
                console.warn(`Direct attack animation: Could not find element for card ${card?.instanceId}`);
            }
        }

        if (targetElement) targetElement.classList.add('direct-hit');

        await this.delay(600);

        if (targetElement) targetElement.classList.remove('direct-hit');
        animatedElements.forEach(el => el.classList.remove('direct-attacking'));
    }

    async animateOpponentPlayCard(card) {
        if (!card || !card.instanceId) {
             console.warn("Cannot animate opponent play: Invalid card data.");
             return;
        }
        console.log(`ANIMATION: Opponent plays ${card.project.title} (${card.instanceId})`);
         // Find the element using instanceId
         const cardEl = this.getCardElement(card);
         if (cardEl) {
             cardEl.classList.add('opponent-played');
             await this.delay(100);
             cardEl.classList.remove('opponent-played');
             await this.delay(200);
         } else {
             // This might happen if the UI update adding the card hasn't fully completed yet.
             console.warn(`Could not find element for opponent played card: ${card.project.title} (${card.instanceId})`);
             await this.delay(300); // Wait anyway to maintain pacing
         }
    }

    animateCardCannotPlay(cardInstanceId) {
        const cardEl = this.cardElements.get(cardInstanceId);
        if (!cardEl) {
             console.warn(`Cannot animate cannot play: Element for ${cardInstanceId} not found.`);
             return;
        }

        console.log(`ANIMATION: Cannot play card ${cardInstanceId}`);
        cardEl.classList.add('cannot-play');
        // Remove class after animation finishes
        setTimeout(() => {
            cardEl?.classList.remove('cannot-play');
        }, 500);
    }

    // --- Floating Text ---
    createFloatingTextContainer() {
        if (!this.battlefieldElement) return;
        // Ensure battlefield has relative or absolute positioning
        if (window.getComputedStyle(this.battlefieldElement).position === 'static') {
            this.battlefieldElement.style.position = 'relative';
        }
        let container = document.getElementById('floating-text-container');
        if (!container) {
            container = document.createElement('div');
            container.id = 'floating-text-container';
            container.classList.add('floating-text-container'); // Add class for styling
            this.battlefieldElement.appendChild(container);
        }
        this.floatingTextContainer = container;
    }

    /**
     * Displays floating text (damage, heal, buff) originating from a card element.
     * @param {string} cardInstanceId - The instance ID of the card emitting the text.
     * @param {string} text - The text to display (e.g., "-5", "+2 HP").
     * @param {'damage' | 'heal' | 'buff' | 'info'} type - The type of text for styling.
     */
    showFloatingText(cardInstanceId, text, type) {
        if (!this.floatingTextContainer) {
            console.warn("Floating text container not found, cannot show text:", text);
            return;
        }
        const cardElement = this.cardElements.get(cardInstanceId);
        if (!cardElement) {
            // console.warn(`Cannot show floating text: Card element ${cardInstanceId} not found.`);
            return; // Don't show text if the card isn't visually present
        }

        const floatingText = new FloatingText(text, type, cardElement, this.floatingTextContainer);
        floatingText.play();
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
        if (!card || !card.instanceId) {
             console.warn("updateCardStats: Invalid card object or missing instanceId", card);
             return;
        }
        const cardEl = this.getCardElement(card); 
        if (!cardEl) {
             // This can happen if the card was destroyed and unregistered before a stat update call.
             // console.warn(`updateCardStats: Card element not found for ${card.instanceId}. Might be destroyed.`);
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