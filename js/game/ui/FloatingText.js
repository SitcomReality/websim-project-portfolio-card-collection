export class FloatingText {
    constructor(text, type, originElement, containerElement) {
        this.text = text;
        this.type = type; // 'damage', 'heal', 'buff', 'info'
        this.originElement = originElement; // The card element from which the text originates
        this.containerElement = containerElement; // The container for all floating texts (e.g., battlefield)
        this.element = null;

        if (!this.originElement || !this.containerElement) {
            console.warn("FloatingText: Missing origin or container element.");
            return;
        }
    }

    create() {
        this.element = document.createElement('div');
        this.element.classList.add('floating-text', `floating-text-${this.type}`);
        this.element.textContent = this.text;

        // Calculate initial position relative to the container
        const containerRect = this.containerElement.getBoundingClientRect();
        const originRect = this.originElement.getBoundingClientRect();

        // Center of the origin element relative to the container's top-left
        let startX = originRect.left + originRect.width / 2 - containerRect.left;
        let startY = originRect.top + originRect.height / 2 - containerRect.top;

        // Adjust for text width/height to center the text itself
        // This is a bit of a guess as text isn't rendered yet, but helps.
        // A more precise method would be to render off-screen, measure, then position.
        startX -= (this.text.length * 8); // Approximate half-width (8px per char estimate)
        startY -= 10; // Approximate half-height (1.8rem font ~20px)

        this.element.style.left = `${startX}px`;
        this.element.style.top = `${startY}px`;
        
        // Initial styles for animation (managed by CSS)
        this.element.style.opacity = '0'; // Start transparent
        this.element.style.transform = 'translateY(0) scale(0.8)'; // Start slightly scaled down

        this.containerElement.appendChild(this.element);
    }

    play() {
        if (!this.originElement || !this.containerElement) return;

        this.create();
        if (!this.element) return;

        // The animation is primarily handled by CSS 'floatUpFadeOut'
        // We just need to trigger it by setting opacity and transform to their "start" state of the animation.
        // The CSS animation will then take over.
        requestAnimationFrame(() => {
            if (this.element) { // Check if element still exists
                // These values should match the 0% keyframe of 'floatUpFadeOut'
                this.element.style.opacity = '1';
                this.element.style.transform = 'translateY(0) scale(0.8)';
            }
        });

        // Remove the element after animation completes (duration from CSS)
        // Ensure this matches the animation duration in animations.css
        const animationDuration = 1200; // ms, matches floatUpFadeOut animation
        setTimeout(() => {
            if (this.element && this.element.parentNode === this.containerElement) {
                this.containerElement.removeChild(this.element);
            }
            this.element = null; // Clear reference
        }, animationDuration);
    }
}