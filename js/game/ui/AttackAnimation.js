/**
 * Handles the creation and animation of the visual attack effect
 * between two card elements.
 */
export class AttackAnimation {
    constructor(containerElement) {
        this.container = containerElement;
        if (!this.container) {
            console.error("AttackAnimation requires a valid container element.");
            // Fallback or throw error? For now, log and proceed.
            this.container = document.body; // Less ideal fallback
        }
    }

    /**
     * Creates, animates, and removes the attack visual effect.
     * @param {HTMLElement} attackerEl - The attacking card's DOM element.
     * @param {HTMLElement} defenderEl - The defending card's DOM element.
     * @param {number} damage - The amount of damage (used for scaling intensity).
     * @returns {Promise<void>} A promise that resolves when the animation completes.
     */
    play(attackerEl, defenderEl, damage) {
        return new Promise(resolve => {
            if (!this.container || !attackerEl || !defenderEl) {
                 console.warn("Attack animation skipped: Missing container or elements.");
                 resolve();
                 return;
            }

            // --- Calculate Positions ---
            const containerRect = this.container.getBoundingClientRect();
            const startRect = attackerEl.getBoundingClientRect();
            const endRect = defenderEl.getBoundingClientRect();

            // Center of the cards relative to the container
            const startX = startRect.left + startRect.width / 2 - containerRect.left;
            const startY = startRect.top + startRect.height / 2 - containerRect.top;
            const endX = endRect.left + endRect.width / 2 - containerRect.left;
            const endY = endRect.top + endRect.height / 2 - containerRect.top;

            // --- Calculate Intensity ---
            // Clamp damage between 1 and 10 for scaling
            const intensity = Math.max(1, Math.min(10, damage || 1));
            // Scale factor (e.g., 0.5 to 1.5 based on intensity)
            const scaleFactor = 0.5 + (intensity / 10);
             // Duration (e.g., 600ms down to 300ms based on intensity)
            const duration = Math.max(300, 700 - intensity * 40);

            // --- Create Effect Element ---
            const effectEl = document.createElement('div');
            effectEl.classList.add('attack-effect');

            // --- Apply Styles & Position ---
            effectEl.style.setProperty('--attack-intensity', intensity);
            effectEl.style.setProperty('--attack-scale', scaleFactor);
             effectEl.style.setProperty('--attack-duration', `${duration}ms`);
            // Set initial position (might need slight adjustment based on final CSS)
            effectEl.style.left = `${startX}px`;
            effectEl.style.top = `${startY}px`;
            // We'll use translate for the animation itself

            // --- Append to Container ---
            this.container.appendChild(effectEl);

            // --- Animate ---
            // Use Web Animations API for more control
            const keyframes = [
                { transform: `translate(-50%, -50%) scale(0.5)`, opacity: 0.8 }, // Start small at attacker
                { transform: `translate(${endX - startX - (effectEl.offsetWidth/2)}px, ${endY - startY - (effectEl.offsetHeight/2)}px) scale(${scaleFactor * 1.5})`, opacity: 1, offset: 0.8 }, // Expand towards defender
                { transform: `translate(${endX - startX - (effectEl.offsetWidth/2)}px, ${endY - startY - (effectEl.offsetHeight/2)}px) scale(${scaleFactor * 0.5})`, opacity: 0 } // Fade out at defender
            ];

            const timing = {
                duration: duration,
                easing: 'cubic-bezier(0.25, 1, 0.5, 1)', // Fast out
                fill: 'forwards'
            };

            const animation = effectEl.animate(keyframes, timing);

            animation.onfinish = () => {
                // --- Cleanup ---
                 if (effectEl.parentNode === this.container) {
                     this.container.removeChild(effectEl);
                 }
                resolve(); // Resolve the promise when animation is done
            };

            animation.onerror = (err) => {
                 console.error("Attack animation error:", err);
                  if (effectEl.parentNode === this.container) {
                     this.container.removeChild(effectEl); // Cleanup on error too
                 }
                 resolve(); // Resolve even on error to not block game flow
            }
        });
    }
}