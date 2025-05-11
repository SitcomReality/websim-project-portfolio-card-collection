export class ToastManager {
    constructor() {
        this.toastContainer = this.createToastContainer();
    }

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

    show(message, type = 'info') {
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
}